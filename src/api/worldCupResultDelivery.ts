import { getSession, sessionAuthSource } from '../auth/session';
import type { AuthSource } from '../auth/types';
import { toApiError } from './apiError';
import {
  isAccepted,
  isRetryable,
  MAX_EVENT_AGE_MS,
  RETRY_DELAYS_MS,
  STOP_COOLDOWN_MS,
} from './retryPolicy';
import { worldCupApi, type WorldCupApi, type WorldCupResult } from './worldCups';

/*
 * 월드컵 우승 결과 전송(공통 ADR-070). 한 판을 결승까지 마칠 때 한 번만 보낸다. 대결마다 보내지 않고, 중간에 그만둔 판은 보내지 않는다.
 * 행동 이벤트 전송(ADR 2026-10-30-behavior-event-delivery, events/eventTracker.ts)과 같은 규칙이다.
 * - 결과를 만들자마자 그 소비자의 임시 큐(localStorage)에 넣고 보낸다. 성공하거나 다시 보내도 소용없는 4xx일 때만 지운다.
 *   보내는 중이나 재시도를 기다리는 중에 탭이 닫혀도 큐에 남아 다음에 같은 id로 다시 보낸다(서버는 같은 id를 한 번만 저장한다).
 * - 연결 실패·5xx·429는 처음 1번 뒤 3번 더 보낸다(대기 1·2·4초, Retry-After가 더 길면 그만큼). 그래도 실패하거나, 401(토큰 갱신 뒤에도
 *   세션이 끝남)이거나, Retry-After가 30초보다 길면 큐에 남겨 다음 계기(월드컵 화면에 들어올 때)에 다시 보낸다.
 * - 큐는 계정별이다. 서버는 요청 토큰의 계정으로 결과를 기록하므로 다른 계정 큐를 지금 토큰으로 보내면 남의 결과가 된다.
 *   그래서 보내기 전마다(재시도·큐의 항목마다) 지금 로그인한 소비자가 큐 주인인지 확인하고, 다르면 멈추고 큐는 그대로 둔다.
 * - 화면은 이 전송을 기다리지 않고, 예외를 던지지 않는다.
 *
 * 행동 이벤트 큐와 맞추지 않은 것: 큐 한도는 계정당 50건이다(이벤트는 500건). 한 판에 결과 1건이라 훨씬 적게 쌓이기 때문이다.
 * 429·503의 쉬는 시간(STOP_COOLDOWN_MS 동안 새 전송을 시작하지 않음)도 두지 않았다. 결과는 판이 끝날 때 한 번만 생겨서
 * 오프라인에서 요청이 반복될 일이 없고, 다음 월드컵 화면 진입 때 큐를 한 번 보낸다.
 */

/** 임시 큐 키 접두사. 결과마다 키를 따로 둬서 같은 계정의 탭 여럿이 서로 덮어쓰지 않는다. */
export const RESULT_QUEUE_KEY_PREFIX = 'rocket.worldCupResultQueue.v1:';
/** 계정당 보관 한도. 넘치면 오래된 것부터 지운다. */
export const MAX_QUEUED_RESULTS = 50;
/** 발생 후 이만큼 지난 결과는 보내지 않고 버린다(행동 이벤트와 같은 7일). */
export const MAX_RESULT_AGE_MS = MAX_EVENT_AGE_MS;

const FORBIDDEN_STATUS = 403;
const UNAUTHORIZED_STATUS = 401;

/** 임시 큐에 둔 결과. */
export interface PendingResult {
  worldCupId: string;
  result: WorldCupResult;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isPendingResult(value: unknown): value is PendingResult {
  return (
    isRecord(value) &&
    typeof value.worldCupId === 'string' &&
    isRecord(value.result) &&
    typeof value.result.id === 'string' &&
    typeof value.result.winnerProductId === 'string' &&
    typeof value.result.occurredAt === 'string'
  );
}

export interface ResultQueueStore {
  /** 그 계정의 큐(오래된 것부터). 보관 기간·한도를 넘은 결과는 이때 지운다. */
  read(owner: string): PendingResult[];
  add(owner: string, pending: PendingResult): void;
  remove(owner: string, resultId: string): void;
  clear(owner: string): void;
}

interface ResultQueueStoreOptions {
  /** 접근 자체가 예외를 던질 수 있다(사생활 보호 모드, 저장소 차단). */
  getStorage?: () => Storage;
  now?: () => number;
}

/**
 * localStorage 기반 큐. 저장소에 쓰지 못하면(용량 초과·접근 불가) 그 결과를 메모리에 두고, 다음에 읽을 때 저장소가 되면 옮긴다.
 * 저장소 오류는 경고를 한 번만 남긴다(결과·계정 정보는 남기지 않는다).
 */
export function createResultQueueStore({
  getStorage = () => window.localStorage,
  now = Date.now,
}: ResultQueueStoreOptions = {}): ResultQueueStore {
  /** 저장소에 쓰지 못한 결과. 소비자 id → 결과 id → 결과. */
  const memoryQueues = new Map<string, Map<string, PendingResult>>();
  let hasWarned = false;

  function warnOnce(message: string, error: unknown) {
    if (hasWarned) return;
    hasWarned = true;
    console.warn(message, error instanceof Error ? error.name : typeof error);
  }

  function ownerPrefix(owner: string): string {
    return `${RESULT_QUEUE_KEY_PREFIX}${owner}:`;
  }

  function openStorage(): Storage | null {
    try {
      return getStorage();
    } catch (error) {
      warnOnce('[worldcup] 저장소에 접근할 수 없어 임시 큐를 메모리에 둡니다.', error);
      return null;
    }
  }

  function memoryOf(owner: string): Map<string, PendingResult> {
    let queue = memoryQueues.get(owner);
    if (!queue) {
      queue = new Map();
      memoryQueues.set(owner, queue);
    }
    return queue;
  }

  function removeOne(storage: Storage | null, owner: string, resultId: string) {
    memoryQueues.get(owner)?.delete(resultId);
    if (!storage) return;
    try {
      storage.removeItem(`${ownerPrefix(owner)}${resultId}`);
    } catch (error) {
      warnOnce('[worldcup] 임시 큐에서 지우지 못했습니다.', error);
    }
  }

  /** 저장소에서 그 계정의 결과를 읽는다. 읽을 수 없는 값은 지운다. */
  function readStorage(storage: Storage, owner: string): Map<string, PendingResult> {
    const found = new Map<string, PendingResult>();
    const prefix = ownerPrefix(owner);
    const keys: string[] = [];
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key?.startsWith(prefix)) keys.push(key);
    }
    for (const key of keys) {
      const resultId = key.slice(prefix.length);
      let parsed: unknown = null;
      try {
        parsed = JSON.parse(storage.getItem(key) ?? 'null');
      } catch {
        // JSON이 아닌 값. 아래에서 그 키를 지운다.
      }
      if (isPendingResult(parsed) && parsed.result.id === resultId) found.set(resultId, parsed);
      else storage.removeItem(key);
    }
    return found;
  }

  function collect(owner: string): PendingResult[] {
    const storage = openStorage();
    const records = new Map<string, PendingResult>();
    if (storage) {
      try {
        readStorage(storage, owner).forEach((pending, id) => records.set(id, pending));
        // 메모리에만 있던 결과를 저장소로 옮긴다. 아직 쓸 수 없으면 메모리에 둔다.
        memoryQueues.get(owner)?.forEach((pending, id) => {
          storage.setItem(`${ownerPrefix(owner)}${id}`, JSON.stringify(pending));
          memoryQueues.get(owner)?.delete(id);
          records.set(id, pending);
        });
      } catch (error) {
        warnOnce('[worldcup] 임시 큐를 읽거나 옮기지 못했습니다.', error);
      }
    }
    memoryQueues.get(owner)?.forEach((pending, id) => {
      if (!records.has(id)) records.set(id, pending);
    });

    const oldest = now() - MAX_RESULT_AGE_MS;
    const sorted = [...records.values()].sort((a, b) =>
      a.result.occurredAt.localeCompare(b.result.occurredAt),
    );
    const kept: PendingResult[] = [];
    for (const pending of sorted) {
      if (Date.parse(pending.result.occurredAt) < oldest)
        removeOne(storage, owner, pending.result.id);
      else kept.push(pending);
    }
    const overflow = kept.length - MAX_QUEUED_RESULTS;
    if (overflow <= 0) return kept;
    kept.slice(0, overflow).forEach((pending) => removeOne(storage, owner, pending.result.id));
    return kept.slice(overflow);
  }

  return {
    read: collect,
    add(owner, pending) {
      const storage = openStorage();
      try {
        if (!storage) throw new Error('storage unavailable');
        storage.setItem(`${ownerPrefix(owner)}${pending.result.id}`, JSON.stringify(pending));
      } catch (error) {
        // 화면은 그대로 두고, 이 탭이 살아 있는 동안 메모리에서 다시 보낸다.
        if (storage) warnOnce('[worldcup] 임시 큐를 저장하지 못해 메모리에 둡니다.', error);
        memoryOf(owner).set(pending.result.id, pending);
      }
    },
    remove(owner, resultId) {
      removeOne(openStorage(), owner, resultId);
    },
    clear(owner) {
      const storage = openStorage();
      memoryQueues.delete(owner);
      if (!storage) return;
      try {
        const prefix = ownerPrefix(owner);
        const keys: string[] = [];
        for (let index = 0; index < storage.length; index += 1) {
          const key = storage.key(index);
          if (key?.startsWith(prefix)) keys.push(key);
        }
        keys.forEach((key) => storage.removeItem(key));
      } catch (error) {
        warnOnce('[worldcup] 임시 큐를 비우지 못했습니다.', error);
      }
    },
  };
}

/** 지금 로그인한 소비자 id. 소비자가 아니면 null. 요청에 붙는 토큰의 계정과 같다(apiClient가 같은 세션을 쓴다). */
function getConsumerOwner(): string | null {
  const session = getSession();
  return session?.role === 'consumer' ? session.consumer.id : null;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface DeliveryOptions {
  api?: Pick<WorldCupApi, 'submitResult'>;
  /** 지금 로그인한 소비자 id. 소비자가 아니면 null. 전송을 시작할 때와 보내기 전마다 부른다. */
  getOwnerId?: () => string | null;
  store?: ResultQueueStore;
  sleep?: (ms: number) => Promise<void>;
}

/** 결과 하나를 보낸 결과. keep은 큐에 남겨 다음 계기에 다시 보낸다. */
type SendOutcome = 'sent' | 'dropped' | 'forbidden' | 'keep' | 'stopped';

interface SendArgs {
  api: Pick<WorldCupApi, 'submitResult'>;
  pending: PendingResult;
  /** 큐 주인. 없으면 계정 확인을 건너뛴다(큐에 두지 않는 전송). */
  owner: string | null;
  getOwnerId: () => string | null;
  sleep: (ms: number) => Promise<void>;
  /** 실패 뒤 다시 보내는 최대 횟수. 큐를 다시 보낼 때는 0이다. */
  maxRetries: number;
  onFirstAttempt?: () => void;
}

async function sendWithRetries({
  api,
  pending,
  owner,
  getOwnerId,
  sleep,
  maxRetries,
  onFirstAttempt,
}: SendArgs): Promise<SendOutcome> {
  for (let attempt = 0; ; attempt += 1) {
    // 기다리는 사이 로그아웃·계정 전환이 있었으면 다른 계정 토큰으로 보내지 않는다. 큐에 그대로 둔다.
    if (owner && getOwnerId() !== owner) return 'stopped';
    try {
      await api.submitResult(pending.worldCupId, pending.result);
      return 'sent';
    } catch (caught) {
      const error = toApiError(caught);
      if (attempt === 0) onFirstAttempt?.();
      // 202인데 응답 모양만 틀렸으면 서버는 받은 것으로 본다.
      if (isAccepted(error)) return 'sent';
      if (isRetryable(error)) {
        const retryAfterMs = error.retryAfterMs ?? 0;
        // 서버가 쉬는 시간보다 오래 기다리라고 하면 여기서 붙잡고 있지 않고 멈춘다.
        if (attempt >= maxRetries || retryAfterMs > STOP_COOLDOWN_MS) return 'keep';
        await sleep(Math.max(RETRY_DELAYS_MS[attempt] ?? 0, retryAfterMs));
        continue;
      }
      // 연결 정보가 없거나(status null) 401이면 토큰 갱신 뒤에도 세션이 끝난 것이다. 큐에 두고 다음 계기에 다시 보낸다.
      if (error.status === null || error.status === UNAUTHORIZED_STATUS) return 'keep';
      // CONSUMER_ONLY·ACCOUNT_WITHDRAWN: 이 계정으로는 다시 보내도 저장되지 않는다.
      if (error.status === FORBIDDEN_STATUS) return 'forbidden';
      // 그 밖의 4xx는 다시 보내도 같은 결과라 버린다.
      return 'dropped';
    }
  }
}

export type DeliveryOutcome = 'sent' | 'queued' | 'dropped' | 'stopped';

export interface Delivery {
  /** 첫 요청이 끝날 때(성공이든 실패든) 이행한다. 랭킹은 이때부터 받는다. 거부되지 않는다. */
  firstAttempt: Promise<void>;
  /**
   * 재시도까지 끝났을 때 결과를 알린다. 거부되지 않는다.
   * sent 성공 / queued 큐에 남김(다음 계기에 다시 보낸다) / dropped 버림(그 밖의 4xx·403, 큐에 둘 소비자가 없을 때의 실패)
   * / stopped 계정이 바뀌어 멈춤(큐에 남는다).
   */
  completed: Promise<DeliveryOutcome>;
}

/**
 * 우승 결과를 보낸다. 예외를 던지지 않고, 화면이 기다릴 필요도 없다.
 * 로그인한 소비자가 아니면(큐 주인 없음) 큐에 두지 않고 한 번 보내 보기만 한다.
 */
export function deliverWorldCupResult(
  worldCupId: string,
  result: WorldCupResult,
  {
    api = worldCupApi,
    getOwnerId = getConsumerOwner,
    store = createResultQueueStore(),
    sleep = defaultSleep,
  }: DeliveryOptions = {},
): Delivery {
  const pending: PendingResult = { worldCupId, result };
  const owner = getOwnerId();
  let markFirstAttempt: () => void = () => undefined;
  const firstAttempt = new Promise<void>((resolve) => {
    markFirstAttempt = resolve;
  });

  async function run(): Promise<DeliveryOutcome> {
    // 먼저 큐에 넣고 보낸다. 보내는 중에 탭이 닫혀도 결과가 남는다.
    if (owner) store.add(owner, pending);
    const outcome = await sendWithRetries({
      api,
      pending,
      owner,
      getOwnerId,
      sleep,
      maxRetries: owner ? RETRY_DELAYS_MS.length : 0,
      onFirstAttempt: markFirstAttempt,
    });
    markFirstAttempt();
    if (outcome === 'sent' || outcome === 'dropped') {
      if (owner) store.remove(owner, result.id);
      return outcome;
    }
    if (outcome === 'forbidden') {
      if (owner) store.clear(owner);
      console.warn('[worldcup] 이 계정은 우승 결과를 보낼 수 없어 임시 큐를 비웠습니다.');
      return 'dropped';
    }
    if (outcome === 'stopped') return 'stopped';
    if (!owner) return 'dropped';
    // 경고에는 결과·계정 정보를 남기지 않는다.
    console.warn('[worldcup] 우승 결과를 보내지 못해 임시 큐에 두었습니다.');
    return 'queued';
  }

  return { firstAttempt, completed: run().catch((): DeliveryOutcome => 'dropped') };
}

/** 지금 큐를 다시 보내는 중인 전송. 계기가 겹쳐도(online·탭 숨김·로그인·화면 진입) 같은 결과를 동시에 두 번 보내지 않는다. */
let runningFlush: Promise<void> | null = null;

async function flushQueue({
  api = worldCupApi,
  getOwnerId = getConsumerOwner,
  store = createResultQueueStore(),
  sleep = defaultSleep,
}: DeliveryOptions): Promise<void> {
  const owner = getOwnerId();
  if (!owner) return;
  for (const pending of store.read(owner)) {
    const outcome = await sendWithRetries({
      api,
      pending,
      owner,
      getOwnerId,
      sleep,
      maxRetries: 0,
    });
    if (outcome === 'sent' || outcome === 'dropped') {
      store.remove(owner, pending.result.id);
      continue;
    }
    if (outcome === 'forbidden') {
      store.clear(owner);
      console.warn('[worldcup] 이 계정은 우승 결과를 보낼 수 없어 임시 큐를 비웠습니다.');
    }
    return;
  }
}

/**
 * 임시 큐에 둔 결과를 다시 보낸다. 지금 로그인한 소비자의 큐만 읽고, 항목마다 보내기 전에 지금 소비자가 큐 주인인지 확인한다.
 * 성공·다시 보내도 소용없는 4xx는 큐에서 지우고, 연결 실패·5xx·429·401을 만나거나 계정이 바뀌면 멈추고 나머지는 큐에 남긴다.
 * 403이면 그 계정의 큐를 비운다. 이미 보내는 중이면 그 전송을 이어 받는다(같은 결과를 두 번 보내지 않는다).
 * 부르는 계기: 월드컵 목록·대결 화면에 들어올 때(useFlushWorldCupResults), startWorldCupResultRetry가 연결하는 로그인·online·탭 숨김.
 */
export function flushWorldCupResultQueue(options: DeliveryOptions = {}): Promise<void> {
  if (runningFlush) return runningFlush;
  const current: Promise<void> = flushQueue(options)
    .catch((error: unknown) => {
      console.warn(
        '[worldcup] 우승 결과 전송 중 예기치 못한 오류가 났습니다.',
        toApiError(error).code,
      );
    })
    .finally(() => {
      if (runningFlush === current) runningFlush = null;
    });
  runningFlush = current;
  return current;
}

export interface WorldCupResultRetryOptions extends DeliveryOptions {
  source?: AuthSource;
  target?: Window;
}

function isConsumerSignedIn(source: AuthSource): boolean {
  const state = source.getSnapshot();
  return state.status === 'authenticated' && state.role === 'consumer' && !state.isSignupPending;
}

/**
 * 임시 큐를 다시 보낼 계기를 연결한다(main.tsx가 앱 시작 때 한 번 부른다). 해제 함수를 돌려준다. 행동 이벤트의 startEventTracker와 같은 계기다.
 * - 소비자가 로그인 상태가 될 때(새로고침 복원·로그인): 그 소비자의 큐만 보낸다.
 * - 연결이 돌아올 때(online).
 * - 탭이 가려지거나 닫힐 때(visibilitychange hidden·pagehide). 결과는 만들 때 이미 큐에 저장했으므로 응답 전에 탭이 닫혀도 잃지 않는다.
 *   navigator.sendBeacon은 Authorization 헤더를 붙일 수 없어 쓰지 않는다.
 * 해제하면 구독과 리스너를 모두 푼다.
 */
export function startWorldCupResultRetry({
  source = sessionAuthSource,
  target = window,
  ...deliveryOptions
}: WorldCupResultRetryOptions = {}): () => void {
  const flush = () => {
    void flushWorldCupResultQueue(deliveryOptions);
  };
  const handleVisibilityChange = () => {
    if (target.document.visibilityState === 'hidden') flush();
  };

  const unsubscribe = source.subscribe(() => {
    if (isConsumerSignedIn(source)) flush();
  });
  target.addEventListener('online', flush);
  target.addEventListener('pagehide', flush);
  target.document.addEventListener('visibilitychange', handleVisibilityChange);
  if (isConsumerSignedIn(source)) flush();

  return () => {
    unsubscribe();
    target.removeEventListener('online', flush);
    target.removeEventListener('pagehide', flush);
    target.document.removeEventListener('visibilitychange', handleVisibilityChange);
  };
}
