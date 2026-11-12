import { getSession } from '../auth/session';
import { ApiError, CLIENT_ERROR_CODES } from './apiError';
import { worldCupApi, type WorldCupApi, type WorldCupResult } from './worldCups';

/*
 * 월드컵 우승 결과 전송(공통 ADR-070). 한 판을 결승까지 마칠 때 한 번만 보낸다. 대결마다 보내지 않고, 중간에 그만둔 판은 보내지 않는다.
 * 행동 이벤트(ADR 2026-10-30-behavior-event-delivery)와 같은 규칙이다: 실패하면 처음 1번 뒤 3번 더 보내고(대기 1·2·4초),
 * 그래도 실패하면 임시 큐(localStorage)에 두었다가 다시 보낸다. 화면은 이 전송을 기다리지 않는다.
 *
 * 임시 큐는 계정별이다. 서버는 요청 토큰의 계정으로 결과를 기록하므로 다른 계정 큐를 지금 토큰으로 보내면 남의 결과가 된다.
 * 결과마다 키를 따로 둬서 같은 계정의 탭 여럿이 서로 덮어쓰지 않는다.
 */

/** 처음 요청 뒤 더 보내는 최대 횟수. */
export const MAX_RESULT_RETRIES = 3;
/** 재시도 전 대기(ms). */
export const RESULT_RETRY_DELAYS_MS: readonly number[] = [1000, 2000, 4000];
export const RESULT_QUEUE_KEY_PREFIX = 'rocket.worldCupResultQueue.v1:';
/** 계정당 보관 한도. 넘치면 오래된 것부터 지운다. */
export const MAX_QUEUED_RESULTS = 50;

/** 임시 큐에 둔 결과. */
interface PendingResult {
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
  /** 그 계정의 큐(오래된 것부터). */
  read(owner: string): PendingResult[];
  add(owner: string, pending: PendingResult): void;
  remove(owner: string, resultId: string): void;
}

/** localStorage 기반 큐. 접근 자체가 예외를 던질 수 있어(사생활 보호 모드) 그때는 아무것도 저장하지 못한다. */
export function createResultQueueStore(
  getStorage: () => Storage = () => localStorage,
): ResultQueueStore {
  function keyOf(owner: string, resultId: string) {
    return `${RESULT_QUEUE_KEY_PREFIX}${owner}:${resultId}`;
  }
  function entries(owner: string): { key: string; pending: PendingResult }[] {
    try {
      const storage = getStorage();
      const prefix = `${RESULT_QUEUE_KEY_PREFIX}${owner}:`;
      const found: { key: string; pending: PendingResult }[] = [];
      for (let index = 0; index < storage.length; index += 1) {
        const key = storage.key(index);
        if (!key?.startsWith(prefix)) continue;
        const parsed: unknown = JSON.parse(storage.getItem(key) ?? 'null');
        if (isPendingResult(parsed)) found.push({ key, pending: parsed });
      }
      return found.sort((a, b) =>
        a.pending.result.occurredAt.localeCompare(b.pending.result.occurredAt),
      );
    } catch {
      // 저장소를 못 쓰거나 값이 깨졌다. 큐가 없는 것으로 본다(보낼 것이 없을 뿐 화면은 멈추지 않는다).
      return [];
    }
  }
  return {
    read: (owner) => entries(owner).map(({ pending }) => pending),
    add(owner, pending) {
      try {
        getStorage().setItem(keyOf(owner, pending.result.id), JSON.stringify(pending));
        const all = entries(owner);
        for (const { key } of all.slice(0, Math.max(0, all.length - MAX_QUEUED_RESULTS))) {
          getStorage().removeItem(key);
        }
      } catch {
        // 용량 초과·저장소 차단: 보관하지 못한다. 결과 한 건은 지표에 꼭 필요한 값이 아니라 화면을 막지 않고 넘어간다.
      }
    },
    remove(owner, resultId) {
      try {
        getStorage().removeItem(keyOf(owner, resultId));
      } catch {
        // 지우지 못해도 다음에 보내면 서버가 같은 id를 중복으로 받아 성공으로 돌려준다.
      }
    },
  };
}

/** 다시 보내 볼 만한 실패: 연결 실패·5xx·429. 그 밖의 4xx는 다시 보내도 같아서 버린다. */
function isRetryable(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  if (error.status === null) return error.code === CLIENT_ERROR_CODES.network;
  return error.status >= 500 || error.status === 429;
}

function getConsumerOwner(): string | null {
  const session = getSession();
  return session?.role === 'consumer' ? session.consumer.id : null;
}

export interface DeliveryOptions {
  api?: Pick<WorldCupApi, 'submitResult'>;
  /** 큐 주인(소비자 id). 로그인한 소비자가 아니면 null이라 큐에 두지 않는다. */
  ownerId?: string | null;
  store?: ResultQueueStore;
  sleep?: (ms: number) => Promise<void>;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export type DeliveryOutcome = 'sent' | 'queued' | 'dropped';

export interface Delivery {
  /** 첫 요청이 끝날 때(성공이든 실패든) 이행한다. 랭킹은 이때부터 받는다. 거부되지 않는다. */
  firstAttempt: Promise<void>;
  /** 재시도까지 끝났을 때 결과를 알린다. 거부되지 않는다. */
  completed: Promise<DeliveryOutcome>;
}

/**
 * 우승 결과를 보낸다. 예외를 던지지 않고, 화면이 기다릴 필요도 없다.
 * 성공하면 sent, 재시도까지 실패하면 그 소비자의 임시 큐에 두고 queued, 다시 보내도 소용없는 오류(그 밖의 4xx)는 dropped다.
 */
export function deliverWorldCupResult(
  worldCupId: string,
  result: WorldCupResult,
  {
    api = worldCupApi,
    ownerId = getConsumerOwner(),
    store = createResultQueueStore(),
    sleep = defaultSleep,
  }: DeliveryOptions = {},
): Delivery {
  let markFirstAttempt: () => void = () => undefined;
  const firstAttempt = new Promise<void>((resolve) => {
    markFirstAttempt = resolve;
  });

  async function run(): Promise<DeliveryOutcome> {
    for (let attempt = 0; ; attempt += 1) {
      try {
        await api.submitResult(worldCupId, result);
        markFirstAttempt();
        return 'sent';
      } catch (error) {
        markFirstAttempt();
        if (!isRetryable(error)) return 'dropped';
        if (attempt >= MAX_RESULT_RETRIES) {
          if (ownerId) store.add(ownerId, { worldCupId, result });
          return 'queued';
        }
        await sleep(RESULT_RETRY_DELAYS_MS[attempt]);
      }
    }
  }

  return { firstAttempt, completed: run() };
}

/**
 * 임시 큐에 둔 결과를 다시 보낸다(월드컵 화면에 들어올 때 한 번). 지금 로그인한 소비자의 큐만 읽는다.
 * 성공·중복·다시 보내도 소용없는 오류는 큐에서 지우고, 연결 실패·5xx·429를 만나면 멈추고 나머지는 다음 기회로 둔다.
 */
export async function flushWorldCupResultQueue({
  api = worldCupApi,
  ownerId = getConsumerOwner(),
  store = createResultQueueStore(),
}: Omit<DeliveryOptions, 'sleep'> = {}): Promise<void> {
  if (!ownerId) return;
  for (const { worldCupId, result } of store.read(ownerId)) {
    try {
      await api.submitResult(worldCupId, result);
    } catch (error) {
      if (isRetryable(error)) return;
    }
    store.remove(ownerId, result.id);
  }
}
