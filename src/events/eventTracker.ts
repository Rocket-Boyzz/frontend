import { type ApiError, toApiError } from '../api/apiError';
import {
  type BehaviorEvent,
  type BehaviorEventType,
  createBehaviorEvent,
  type EventBatchResponse,
  sendBehaviorEvents,
} from '../api/events';
import type { EventQueueStore } from './eventQueueStore';

/**
 * 행동 이벤트 공통 전송(ROC-52). 화면은 track만 부르고, 묶음·재시도·임시 큐는 여기서 처리한다.
 * 근거: CLAUDE.md "최대 3회 재시도 후 임시 큐, 화면은 멈추지 않음", 서비스 플로우 §4-4, 공통 ADR-015·026.
 *
 * 이벤트는 만들자마자 그 소비자의 임시 큐(eventQueueStore)에 넣고, 큐에서 꺼내 보낸 뒤 성공한 것만 지운다.
 * 보내는 중에 탭이 닫혀도 큐에 남아 다음에 같은 id로 다시 보낸다. 서버는 이미 저장한 id를 duplicates로 돌려주고(ADR-026),
 * 그것도 성공으로 본다.
 */

/** 이 시간 안에 생긴 이벤트를 한 요청으로 묶는다. 목록 노출(impression)이 한 번에 여러 건 생기는 경우를 위해서다. */
export const BATCH_DELAY_MS = 1000;

/** 한 요청에 담는 최대 건수. 백엔드에 상한은 없지만 요청 하나가 너무 커지지 않게 나눈다. */
export const MAX_BATCH_SIZE = 50;

/** 처음 보낸 뒤 다시 보내기 전 대기 시간. 길이가 재시도 횟수(최대 3회)다. */
export const RETRY_DELAYS_MS: readonly number[] = [1000, 2000, 4000];

/**
 * 재시도까지 실패한 뒤 이 시간 동안은 새 이벤트·묶음 타이머로 전송을 시작하지 않고 큐에만 넣는다.
 * 오프라인·429가 이어질 때 사용자가 움직일 때마다 요청 4번(처음 + 재시도 3회)이 반복되지 않게 한다.
 * online·로그인·탭 숨김(flush)은 이 시간과 상관없이 보낸다. 429·503의 Retry-After가 더 길면 그만큼 쉰다.
 */
export const STOP_COOLDOWN_MS = 30_000;

const INVALID_EVENT_CODE = 'INVALID_EVENT';
const TOO_MANY_REQUESTS_STATUS = 429;
const UNAUTHORIZED_STATUS = 401;
const FORBIDDEN_STATUS = 403;

/** 여러 건을 한 번에 넣을 때 상품마다 다른 값. 이벤트 id·시각은 tracker가 만든다. */
export interface TrackedItem {
  productId: string;
  presentedPrice: number;
}

export interface EventTracker {
  /** 지금 일어난 행동을 기록한다. 바로 끝나고 예외를 던지지 않는다. 로그인한 소비자가 아니면 아무것도 하지 않는다. */
  track(eventType: BehaviorEventType, productId: string, presentedPrice: number): void;
  /**
   * 같은 종류의 이벤트 여러 건을 한 번에 기록한다(ROC-76, 목록 노출). track과 같은 규칙이다.
   * 임시 큐는 건수와 상관없이 한 번만 쓰고 한 번만 읽는다. 바로 끝나고 예외를 던지지 않는다.
   */
  trackMany(eventType: BehaviorEventType, items: readonly TrackedItem[]): void;
  /** 묶음 대기와 쉬는 시간 없이
  /** 묶음 대기와 쉬는 시간 없이 지금 소비자의 큐를 보낸다. 실패해도 거절되지 않는다. */
  flush(): Promise<void>;
  /** 테스트용. 묶음 타이머·쉬는 시간을 지우고 진행 중인 전송·재시도 대기의 결과를 버린다(큐는 그대로). */
  reset(): void;
}

interface EventTrackerOptions {
  /** 지금 로그인한 소비자 id. 소비자가 아니면 null. 요청에 붙는 토큰의 계정과 같아야 한다. */
  getConsumerId: () => string | null;
  store: EventQueueStore;
  send?: (events: readonly BehaviorEvent[]) => Promise<EventBatchResponse>;
}

/** 묶음 하나를 보낸 결과. continue면 큐의 다음 묶음을 보내고, stop이면 다음 계기(새 이벤트·로그인·online)까지 둔다. */
type BatchOutcome = 'continue' | 'stop';

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** 다시 보내면 성공할 수 있는 실패: 연결 실패·시간 초과, 5xx, 429. */
function isRetryable(error: ApiError): boolean {
  if (error.status === null) return error.code === 'NETWORK_ERROR';
  return error.status >= 500 || error.status === TOO_MANY_REQUESTS_STATUS;
}

/** 202인데 응답 모양만 틀렸으면 서버는 받은 것으로 본다. */
function isAccepted(error: ApiError): boolean {
  return error.status !== null && error.status >= 200 && error.status < 300;
}

/**
 * 400 INVALID_EVENT의 details에서 거부된 이벤트 id를 모은다(ADR-026: eventIds, id를 못 읽은 항목은 eventIndexes).
 * 서버는 하나라도 틀리면 묶음 전체를 저장하지 않으므로, 여기 없는 이벤트는 다시 보낸다.
 */
function readRejectedIds(error: ApiError, batch: readonly BehaviorEvent[]): Set<string> {
  const rejected = new Set<string>();
  const batchIds = new Set(batch.map((event) => event.id));
  const { eventIds, eventIndexes } = error.details ?? {};
  if (Array.isArray(eventIds)) {
    eventIds.forEach((id) => {
      if (typeof id === 'string' && batchIds.has(id)) rejected.add(id);
    });
  }
  if (Array.isArray(eventIndexes)) {
    eventIndexes.forEach((index) => {
      if (typeof index === 'number' && batch[index]) rejected.add(batch[index].id);
    });
  }
  return rejected;
}

export function createEventTracker({
  getConsumerId,
  store,
  send = sendBehaviorEvents,
}: EventTrackerOptions): EventTracker {
  let batchTimer: ReturnType<typeof setTimeout> | null = null;
  let running: Promise<void> | null = null;
  /** 보내는 중에 들어온 다음 요청. forced면 끝난 뒤 쉬는 시간과 상관없이 한 번 더 본다. */
  let pendingRequest: 'none' | 'normal' | 'forced' = 'none';
  /** 이 시각 전에는 새 이벤트·묶음 타이머로 전송을 시작하지 않는다(재시도까지 실패한 뒤 쉬는 시간). */
  let cooldownUntil = 0;
  /** 쉬는 시간을 시작한 계정. 다른 소비자로 바뀌면 그 소비자의 새 이벤트는 쉬지 않고 보낸다. */
  let cooldownOwner: string | null = null;
  /** reset 때 올린다. 이전 세대의 전송·대기는 결과를 반영하지 않고 끝난다. */
  let generation = 0;

  function idsOf(events: readonly BehaviorEvent[]): Set<string> {
    return new Set(events.map((event) => event.id));
  }

  /** 재시도까지 실패한 뒤 쉬는 시간을 시작한다. Retry-After가 더 길면 그만큼 쉰다. */
  function startCooldown(owner: string, error: ApiError) {
    cooldownOwner = owner;
    cooldownUntil = Date.now() + Math.max(STOP_COOLDOWN_MS, error.retryAfterMs ?? 0);
  }

  function handleFailure(
    owner: string,
    batch: readonly BehaviorEvent[],
    error: ApiError,
  ): BatchOutcome {
    // 경고에는 오류 코드와 건수만 남긴다(상품·계정 정보를 남기지 않는다).
    if (isAccepted(error)) {
      store.remove(owner, idsOf(batch));
      return 'continue';
    }
    if (isRetryable(error) || error.status === UNAUTHORIZED_STATUS || error.status === null) {
      // 재시도까지 실패했거나, 토큰 갱신 뒤에도 401(세션 종료)이다. 큐에 두고 다음 계기에 다시 보낸다.
      startCooldown(owner, error);
      console.warn('[events] 이벤트를 보내지 못해 임시 큐에 두었습니다.', error.code, batch.length);
      return 'stop';
    }
    if (error.status === FORBIDDEN_STATUS) {
      // CONSUMER_ONLY·ACCOUNT_WITHDRAWN: 이 계정으로는 다시 보내도 저장되지 않는다.
      const queued = store.read(owner).length;
      store.clear(owner);
      console.warn(
        '[events] 이 계정은 이벤트를 보낼 수 없어 임시 큐를 비웠습니다.',
        error.code,
        queued,
      );
      return 'stop';
    }
    if (error.code === INVALID_EVENT_CODE) {
      const rejected = readRejectedIds(error, batch);
      // 어느 이벤트가 틀렸는지 알 수 없으면 묶음을 버린다. 그대로 두면 같은 거절이 끝없이 반복된다.
      const dropped = rejected.size > 0 ? rejected : idsOf(batch);
      store.remove(owner, dropped);
      console.warn('[events] 서버가 거부한 이벤트를 버렸습니다.', error.code, dropped.size);
      return 'continue';
    }
    // 그 밖의 4xx는 다시 보내도 같은 결과라 버린다.
    store.remove(owner, idsOf(batch));
    console.warn('[events] 서버가 거부한 이벤트를 버렸습니다.', error.code, batch.length);
    return 'continue';
  }

  async function sendBatch(
    owner: string,
    batch: readonly BehaviorEvent[],
    runGeneration: number,
  ): Promise<BatchOutcome> {
    for (let attempt = 0; ; attempt += 1) {
      // reset됐거나, 기다리는 사이 로그아웃·계정 전환이 있었으면 다른 계정 토큰으로 보내지 않는다. 큐에 그대로 둔다.
      if (runGeneration !== generation || getConsumerId() !== owner) return 'stop';
      try {
        await send(batch);
        if (runGeneration !== generation) return 'stop';
        store.remove(owner, idsOf(batch));
        cooldownUntil = 0;
        return 'continue';
      } catch (caught) {
        if (runGeneration !== generation) return 'stop';
        const error = toApiError(caught);
        const retryAfterMs = error.retryAfterMs ?? 0;
        // 서버가 쉬는 시간보다 오래 기다리라고 하면 여기서 붙잡고 있지 않고 멈춘다(쉬는 시간이 그만큼 길어진다).
        const isTooLongToWait = retryAfterMs > STOP_COOLDOWN_MS;
        if (!isRetryable(error) || attempt >= RETRY_DELAYS_MS.length || isTooLongToWait) {
          return handleFailure(owner, batch, error);
        }
        await wait(Math.max(RETRY_DELAYS_MS[attempt], retryAfterMs));
      }
    }
  }

  async function drainQueue(runGeneration: number): Promise<void> {
    for (;;) {
      const owner = getConsumerId();
      if (!owner || runGeneration !== generation) return;
      const batch = store.read(owner).slice(0, MAX_BATCH_SIZE);
      if (batch.length === 0) return;
      if ((await sendBatch(owner, batch, runGeneration)) === 'stop') return;
    }
  }

  function isCoolingDown(): boolean {
    return cooldownOwner === getConsumerId() && Date.now() < cooldownUntil;
  }

  /** forced는 쉬는 시간과 상관없이 보낸다(online·로그인·탭 숨김). 아니면 쉬는 시간에는 큐에만 둔다. */
  function startFlush(isForced: boolean): Promise<void> {
    if (batchTimer !== null) {
      clearTimeout(batchTimer);
      batchTimer = null;
    }
    if (running) {
      // 보내는 중이면 끝난 뒤 한 번 더 큐를 본다(그사이 계정이 바뀌었거나 새 계기가 생겼을 수 있다).
      // 같은 이벤트를 두 요청으로 동시에 보내지 않도록 진행 중인 전송은 하나만 둔다.
      if (isForced) pendingRequest = 'forced';
      else if (pendingRequest === 'none') pendingRequest = 'normal';
      return running;
    }
    if (!isForced && isCoolingDown()) return Promise.resolve();

    const runGeneration = generation;
    const current: Promise<void> = drainQueue(runGeneration)
      .catch((error: unknown) => {
        console.warn(
          '[events] 이벤트 전송 중 예기치 못한 오류가 났습니다.',
          toApiError(error).code,
        );
      })
      .finally(() => {
        if (running !== current) return;
        running = null;
        const request = pendingRequest;
        pendingRequest = 'none';
        if (request !== 'none') void startFlush(request === 'forced');
      });
    running = current;
    return current;
  }

  function scheduleFlush() {
    if (batchTimer !== null || isCoolingDown()) return;
    batchTimer = setTimeout(() => {
      batchTimer = null;
      void startFlush(false);
    }, BATCH_DELAY_MS);
  }

  /** 이벤트를 큐에 넣고, 큐가 한 묶음 크기에 닿았으면 바로, 아니면 묶음 대기 뒤에 보낸다. 큐를 한 번 쓰고 한 번 읽는다. */
  function enqueue(eventType: BehaviorEventType, items: readonly TrackedItem[]) {
    try {
      const owner = getConsumerId();
      if (!owner || items.length === 0) return;
      store.append(
        owner,
        items.map((item) => createBehaviorEvent(eventType, item.productId, item.presentedPrice)),
      );
      if (store.read(owner).length >= MAX_BATCH_SIZE) void startFlush(false);
      else scheduleFlush();
    } catch (error) {
      // 이벤트를 남기지 못해도 화면은 계속 동작해야 한다.
      console.warn('[events] 이벤트를 기록하지 못했습니다.', (error as Error).name);
    }
  }

  return {
    track(eventType, productId, presentedPrice) {
      enqueue(eventType, [{ productId, presentedPrice }]);
    },
    trackMany: enqueue,
    flush: () => startFlush(true),
    reset() {
      generation += 1;
      if (batchTimer !== null) clearTimeout(batchTimer);
      batchTimer = null;
      running = null;
      pendingRequest = 'none';
      cooldownUntil = 0;
    },
  };
}
