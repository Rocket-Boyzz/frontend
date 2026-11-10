import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest';
import type { BehaviorEvent } from '../api/events';
import { errorBody, mockApi, type MockApiCall, type MockApiReply } from '../test/mockApi';
import { createEventQueueStore, type EventQueueStore } from './eventQueueStore';
import {
  BATCH_DELAY_MS,
  createEventTracker,
  type EventTracker,
  MAX_BATCH_SIZE,
  RETRY_DELAYS_MS,
  STOP_COOLDOWN_MS,
} from './eventTracker';

const CONSUMER_A = 'consumer-a';
const CONSUMER_B = 'consumer-b';
const ACCEPTED: MockApiReply = { status: 202, data: { saved: [], duplicates: [] } };

let server: ReturnType<typeof mockApi> | undefined;
let consumerId: string | null;
let store: EventQueueStore;
let tracker: EventTracker;
let warn: MockInstance<typeof console.warn>;

function serve(reply: (call: MockApiCall, index: number) => MockApiReply) {
  let index = 0;
  server = mockApi((call) => reply(call, index++));
  return server;
}

function sentEvents(call: MockApiCall): BehaviorEvent[] {
  return (call.body as { events: BehaviorEvent[] }).events;
}

function queuedIds(owner: string): string[] {
  return store.read(owner).map((event) => event.id);
}

/** 묶음 대기와 다시 시도 대기를 모두 지나 보낸다. */
async function runPastRetries() {
  await vi.advanceTimersByTimeAsync(
    BATCH_DELAY_MS + RETRY_DELAYS_MS.reduce((sum, delay) => sum + delay, 0) + 100,
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  window.localStorage.clear();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  consumerId = CONSUMER_A;
  store = createEventQueueStore();
  tracker = createEventTracker({ getConsumerId: () => consumerId, store });
});

afterEach(() => {
  tracker.reset();
  vi.unstubAllGlobals();
  server?.restore();
  server = undefined;
  vi.useRealTimers();
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe('공통 이벤트 전송 — 묶음 (ROC-52)', () => {
  it(`ROC-52: ${BATCH_DELAY_MS}ms 안에 생긴 이벤트를 POST /events 한 번에 묶어 보낸다`, async () => {
    const { calls } = serve(() => ACCEPTED);

    tracker.track('impression', 'p-1', 1000);
    tracker.track('impression', 'p-2', 2000);
    tracker.track('product_view', 'p-3', 3000);

    await vi.advanceTimersByTimeAsync(BATCH_DELAY_MS - 1);
    expect(calls).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);

    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ method: 'POST', url: '/events' });
    expect(sentEvents(calls[0])).toMatchObject([
      { eventType: 'impression', productId: 'p-1', presentedPrice: 1000 },
      { eventType: 'impression', productId: 'p-2', presentedPrice: 2000 },
      { eventType: 'product_view', productId: 'p-3', presentedPrice: 3000 },
    ]);
    expect(queuedIds(CONSUMER_A)).toEqual([]);
  });

  it(`ROC-52: 한 요청은 최대 ${MAX_BATCH_SIZE}건이라 넘치면 나눠 보낸다`, async () => {
    const { calls } = serve(() => ACCEPTED);

    for (let index = 0; index < MAX_BATCH_SIZE * 2 + 20; index += 1) {
      tracker.track('impression', `p-${index}`, 1000);
    }
    await vi.advanceTimersByTimeAsync(BATCH_DELAY_MS);

    expect(calls.map((call) => sentEvents(call).length)).toEqual([
      MAX_BATCH_SIZE,
      MAX_BATCH_SIZE,
      20,
    ]);
    const sentIds = calls.flatMap((call) => sentEvents(call).map((event) => event.id));
    expect(new Set(sentIds).size).toBe(MAX_BATCH_SIZE * 2 + 20);
    expect(queuedIds(CONSUMER_A)).toEqual([]);
  });

  it('ROC-52: 보내는 동안 생긴 이벤트는 다음 요청으로 보낸다', async () => {
    const { calls } = serve(() => ({ ...ACCEPTED, delayMs: 300 }));

    tracker.track('impression', 'p-1', 1000);
    await vi.advanceTimersByTimeAsync(BATCH_DELAY_MS + 100);
    tracker.track('impression', 'p-2', 1000);
    await vi.advanceTimersByTimeAsync(BATCH_DELAY_MS + 1000);

    expect(calls.map((call) => sentEvents(call).map((event) => event.productId))).toEqual([
      ['p-1'],
      ['p-2'],
    ]);
  });
});

describe('공통 이벤트 전송 — 여러 건 넣기 trackMany (ROC-76)', () => {
  it('ROC-76: 여러 상품을 한 번에 넣으면 상품마다 이벤트를 만들어 한 요청으로 보낸다', async () => {
    const { calls } = serve(() => ACCEPTED);

    tracker.trackMany('impression', [
      { productId: 'p-1', presentedPrice: 1000 },
      { productId: 'p-2', presentedPrice: 2000 },
      { productId: 'p-3', presentedPrice: 3000 },
    ]);
    await vi.advanceTimersByTimeAsync(BATCH_DELAY_MS);

    expect(calls).toHaveLength(1);
    expect(sentEvents(calls[0])).toMatchObject([
      { eventType: 'impression', productId: 'p-1', presentedPrice: 1000 },
      { eventType: 'impression', productId: 'p-2', presentedPrice: 2000 },
      { eventType: 'impression', productId: 'p-3', presentedPrice: 3000 },
    ]);
    // 요청 필드는 id, eventType, productId, presentedPrice, occurredAt 5개뿐이다.
    expect(Object.keys(sentEvents(calls[0])[0]).sort()).toEqual([
      'eventType',
      'id',
      'occurredAt',
      'presentedPrice',
      'productId',
    ]);
    expect(new Set(sentEvents(calls[0]).map((event) => event.id)).size).toBe(3);
    expect(queuedIds(CONSUMER_A)).toEqual([]);
  });

  it('ROC-76: 임시 큐는 건수와 상관없이 한 번만 읽고 한 번만 쓴다', () => {
    serve(() => ACCEPTED);
    const read = vi.spyOn(store, 'read');
    const append = vi.spyOn(store, 'append');

    tracker.trackMany(
      'impression',
      Array.from({ length: 20 }, (_, index) => ({ productId: `p-${index}`, presentedPrice: 1000 })),
    );

    expect(append).toHaveBeenCalledTimes(1);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it(`ROC-76: 한 번에 ${MAX_BATCH_SIZE}건이 넘게 넣어도 ${MAX_BATCH_SIZE}건씩 나눠 보낸다`, async () => {
    const { calls } = serve(() => ACCEPTED);

    tracker.trackMany(
      'impression',
      Array.from({ length: MAX_BATCH_SIZE + 5 }, (_, index) => ({
        productId: `p-${index}`,
        presentedPrice: 1000,
      })),
    );
    await vi.advanceTimersByTimeAsync(BATCH_DELAY_MS);

    expect(calls.map((call) => sentEvents(call).length)).toEqual([MAX_BATCH_SIZE, 5]);
  });

  it('ROC-76: 로그인한 소비자가 아니면 만들지도 보내지도 않는다', async () => {
    const { calls } = serve(() => ACCEPTED);
    consumerId = null;

    tracker.trackMany('impression', [{ productId: 'p-1', presentedPrice: 1000 }]);
    await vi.advanceTimersByTimeAsync(BATCH_DELAY_MS * 2);

    expect(calls).toHaveLength(0);
    expect(window.localStorage.length).toBe(0);
  });

  it('ROC-76: 빈 목록은 아무것도 하지 않는다', async () => {
    const { calls } = serve(() => ACCEPTED);
    const append = vi.spyOn(store, 'append');

    tracker.trackMany('impression', []);
    await vi.advanceTimersByTimeAsync(BATCH_DELAY_MS * 2);

    expect(append).not.toHaveBeenCalled();
    expect(calls).toHaveLength(0);
  });

  it('ROC-76: 연결 실패는 trackEvent와 같이 3회 다시 보낸 뒤 임시 큐에 둔다', async () => {
    const { calls } = serve(() => 'network-error');

    tracker.trackMany('impression', [
      { productId: 'p-1', presentedPrice: 1000 },
      { productId: 'p-2', presentedPrice: 2000 },
    ]);
    await runPastRetries();

    expect(calls).toHaveLength(1 + RETRY_DELAYS_MS.length);
    expect(store.read(CONSUMER_A).map((event) => event.productId)).toEqual(['p-1', 'p-2']);
  });

  it('ROC-76: 내린 상품이 섞여 400 INVALID_EVENT가 나면 거부된 이벤트만 버리고 나머지는 다시 보낸다', async () => {
    const { calls } = serve((call, index) => {
      if (index > 0) return ACCEPTED;
      const rejected = sentEvents(call).find((event) => event.productId === 'p-2');
      return {
        status: 400,
        data: errorBody('INVALID_EVENT', '내려간 상품', { eventIds: [rejected?.id] }),
      };
    });

    tracker.trackMany('impression', [
      { productId: 'p-1', presentedPrice: 1000 },
      { productId: 'p-2', presentedPrice: 2000 },
      { productId: 'p-3', presentedPrice: 3000 },
    ]);
    await vi.advanceTimersByTimeAsync(BATCH_DELAY_MS + 100);

    expect(calls).toHaveLength(2);
    expect(sentEvents(calls[1]).map((event) => event.productId)).toEqual(['p-1', 'p-3']);
    expect(queuedIds(CONSUMER_A)).toEqual([]);
  });
});

describe('공통 이벤트 전송 — 화면을 막지 않음 (ROC-52)', () => {
  it('ROC-52: track은 기다릴 것 없이 바로 끝나고 전송이 실패해도 예외를 던지지 않는다', async () => {
    serve(() => 'network-error');

    expect(tracker.track('product_view', 'p-1', 1000)).toBeUndefined();
    await runPastRetries();
  });

  it('ROC-52: crypto.randomUUID가 없는 환경(HTTP)에서도 uuid v4 id로 기록한다', () => {
    vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) });

    tracker.track('product_view', 'p-1', 1000);

    vi.unstubAllGlobals();
    expect(store.read(CONSUMER_A)[0].id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it('ROC-52: 이벤트 id를 만들 수 없어도(crypto 없음) 예외를 던지지 않는다', () => {
    vi.stubGlobal('crypto', undefined);

    expect(() => tracker.track('product_view', 'p-1', 1000)).not.toThrow();
    vi.unstubAllGlobals();
    expect(warn).toHaveBeenCalled();
  });

  it('ROC-52: 로그인한 소비자가 아니면 만들지도 보내지도 않는다', async () => {
    const { calls } = serve(() => ACCEPTED);
    consumerId = null;

    tracker.track('product_view', 'p-1', 1000);
    await vi.advanceTimersByTimeAsync(BATCH_DELAY_MS * 2);

    expect(calls).toHaveLength(0);
    expect(window.localStorage.length).toBe(0);
  });
});

describe('공통 이벤트 전송 — 재시도 (ROC-52)', () => {
  it('ROC-52: 연결 실패는 1초·2초·4초 뒤 최대 3회 다시 보내고, 그래도 실패하면 임시 큐에 둔다', async () => {
    const { calls } = serve(() => 'network-error');

    tracker.track('product_view', 'p-1', 1000);
    await vi.advanceTimersByTimeAsync(BATCH_DELAY_MS);
    expect(calls).toHaveLength(1);

    await vi.advanceTimersByTimeAsync(RETRY_DELAYS_MS[0] - 1);
    expect(calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(calls).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(RETRY_DELAYS_MS[1]);
    expect(calls).toHaveLength(3);
    await vi.advanceTimersByTimeAsync(RETRY_DELAYS_MS[2]);
    expect(calls).toHaveLength(4);

    await vi.advanceTimersByTimeAsync(60_000);
    expect(calls).toHaveLength(4);
    // 같은 이벤트를 같은 id로 다시 보냈다(서버가 id로 중복을 거른다).
    expect(new Set(calls.map((call) => sentEvents(call)[0].id)).size).toBe(1);
    expect(queuedIds(CONSUMER_A)).toEqual([sentEvents(calls[0])[0].id]);
    expect(warn).toHaveBeenCalledWith(expect.any(String), 'NETWORK_ERROR', 1);
  });

  it.each<[string, MockApiReply]>([
    ['시간 초과', 'timeout'],
    ['500', { status: 500, data: errorBody('INTERNAL_ERROR', '서버 오류') }],
    ['503', { status: 503 }],
    ['429', { status: 429, data: errorBody('TOO_MANY_REQUESTS', '잠시 후') }],
  ])('ROC-52: %s 는 다시 보내 성공하면 큐에서 지운다', async (_, failure) => {
    const { calls } = serve((_call, index) => (index < 2 ? failure : ACCEPTED));

    tracker.track('product_view', 'p-1', 1000);
    await runPastRetries();

    expect(calls).toHaveLength(3);
    expect(queuedIds(CONSUMER_A)).toEqual([]);
  });

  it.each<[string, MockApiReply]>([
    ['400', { status: 400, data: errorBody('VALIDATION_ERROR', '형식 오류') }],
    ['404', { status: 404, data: errorBody('NOT_FOUND', '없음') }],
    ['409', { status: 409, data: errorBody('CONFLICT', '충돌') }],
  ])('ROC-52: %s 는 다시 보내도 같아 재시도하지 않고 버린다', async (_, failure) => {
    const { calls } = serve(() => failure);

    tracker.track('product_view', 'p-1', 1000);
    await runPastRetries();

    expect(calls).toHaveLength(1);
    expect(queuedIds(CONSUMER_A)).toEqual([]);
  });

  it('ROC-52: 토큰 갱신 뒤에도 401이면 다시 보내지 않고 큐에 남긴다', async () => {
    const { calls } = serve(() => ({ status: 401, data: errorBody('UNAUTHORIZED', '로그인') }));

    tracker.track('product_view', 'p-1', 1000);
    await runPastRetries();

    expect(calls).toHaveLength(1);
    expect(queuedIds(CONSUMER_A)).toHaveLength(1);
  });
});

describe('공통 이벤트 전송 — 응답별 처리 (ROC-52)', () => {
  it('ROC-52: 다시 보낸 이벤트가 duplicates로 와도 성공으로 보고 큐에서 지운다', async () => {
    serve((call) => ({
      status: 202,
      data: { saved: [], duplicates: sentEvents(call).map((event) => event.id) },
    }));

    tracker.track('product_view', 'p-1', 1000);
    await vi.advanceTimersByTimeAsync(BATCH_DELAY_MS);

    expect(queuedIds(CONSUMER_A)).toEqual([]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('ROC-52: 400 INVALID_EVENT는 details의 eventIds·eventIndexes 이벤트만 버리고 나머지를 다시 보낸다', async () => {
    const { calls } = serve((call, index) => {
      if (index > 0) return ACCEPTED;
      const events = sentEvents(call);
      return {
        status: 400,
        data: errorBody('INVALID_EVENT', '틀린 이벤트', {
          eventIds: [events[1].id],
          eventIndexes: [3],
        }),
      };
    });

    ['p-0', 'p-1', 'p-2', 'p-3'].forEach((productId) =>
      tracker.track('impression', productId, 1000),
    );
    await vi.advanceTimersByTimeAsync(BATCH_DELAY_MS);

    expect(calls).toHaveLength(2);
    expect(sentEvents(calls[1]).map((event) => event.productId)).toEqual(['p-0', 'p-2']);
    expect(sentEvents(calls[1]).map((event) => event.id)).toEqual([
      sentEvents(calls[0])[0].id,
      sentEvents(calls[0])[2].id,
    ]);
    expect(queuedIds(CONSUMER_A)).toEqual([]);
    expect(warn).toHaveBeenCalledWith(expect.any(String), 'INVALID_EVENT', 2);
  });

  it('ROC-52: 400 INVALID_EVENT인데 틀린 이벤트를 알 수 없으면 그 묶음을 버린다(무한 재전송 방지)', async () => {
    const { calls } = serve(() => ({
      status: 400,
      data: errorBody('INVALID_EVENT', '틀린 이벤트'),
    }));

    tracker.track('impression', 'p-0', 1000);
    tracker.track('impression', 'p-1', 1000);
    await runPastRetries();

    expect(calls).toHaveLength(1);
    expect(queuedIds(CONSUMER_A)).toEqual([]);
  });

  it.each(['CONSUMER_ONLY', 'ACCOUNT_WITHDRAWN'])(
    'ROC-52: 403 %s 이면 그 계정의 큐를 버리고 다른 계정 큐는 둔다',
    async (code) => {
      const { calls } = serve(() => ({ status: 403, data: errorBody(code, '거부') }));
      store.append(CONSUMER_B, [
        {
          id: 'b-1',
          eventType: 'product_view',
          productId: 'p-9',
          presentedPrice: 1000,
          occurredAt: new Date().toISOString(),
        },
      ]);

      tracker.track('product_view', 'p-1', 1000);
      tracker.track('product_view', 'p-2', 1000);
      await runPastRetries();

      expect(calls).toHaveLength(1);
      expect(queuedIds(CONSUMER_A)).toEqual([]);
      expect(queuedIds(CONSUMER_B)).toEqual(['b-1']);
      expect(warn).toHaveBeenCalledWith(expect.any(String), code, 2);
    },
  );
});

describe('공통 이벤트 전송 — 계정별 큐와 재전송 (ROC-52)', () => {
  it('ROC-52: 큐에 남은 이벤트는 같은 계정일 때만 다시 보내고 다른 계정으로는 보내지 않는다', async () => {
    let isDown = true;
    const { calls } = serve(() => (isDown ? 'network-error' : ACCEPTED));
    tracker.track('product_view', 'p-a', 1000);
    await runPastRetries();
    expect(queuedIds(CONSUMER_A)).toHaveLength(1);

    isDown = false;
    consumerId = CONSUMER_B;
    calls.length = 0;
    await tracker.flush();
    tracker.track('product_view', 'p-b', 2000);
    await vi.advanceTimersByTimeAsync(BATCH_DELAY_MS);

    expect(calls.flatMap((call) => sentEvents(call).map((event) => event.productId))).toEqual([
      'p-b',
    ]);
    expect(queuedIds(CONSUMER_A)).toHaveLength(1);

    consumerId = CONSUMER_A;
    await tracker.flush();
    expect(sentEvents(calls[calls.length - 1]).map((event) => event.productId)).toEqual(['p-a']);
    expect(queuedIds(CONSUMER_A)).toEqual([]);
  });

  it('ROC-52: 다시 시도를 기다리는 사이 계정이 바뀌면 그 계정으로 보내지 않고 큐에 남긴다', async () => {
    const { calls } = serve(() => 'network-error');

    tracker.track('product_view', 'p-a', 1000);
    await vi.advanceTimersByTimeAsync(BATCH_DELAY_MS);
    expect(calls).toHaveLength(1);

    consumerId = CONSUMER_B;
    await runPastRetries();

    expect(calls).toHaveLength(1);
    expect(queuedIds(CONSUMER_A)).toHaveLength(1);
  });

  it('ROC-52: 실패해 큐에 남은 이벤트는 다음 이벤트를 보낼 때 함께 보낸다', async () => {
    let isDown = true;
    const { calls } = serve(() => (isDown ? 'network-error' : ACCEPTED));
    tracker.track('product_view', 'p-1', 1000);
    await runPastRetries();

    isDown = false;
    calls.length = 0;
    // 재시도까지 실패한 뒤 쉬는 시간이 지나야 새 이벤트로 다시 보낸다.
    await vi.advanceTimersByTimeAsync(STOP_COOLDOWN_MS);
    tracker.track('product_view', 'p-2', 1000);
    await vi.advanceTimersByTimeAsync(BATCH_DELAY_MS);

    expect(calls).toHaveLength(1);
    expect(sentEvents(calls[0]).map((event) => event.productId)).toEqual(['p-1', 'p-2']);
    expect(queuedIds(CONSUMER_A)).toEqual([]);
  });

  it('ROC-52: 보내기 전 이벤트도 바로 localStorage에 두어 탭이 닫혀도 남는다', () => {
    serve(() => ACCEPTED);

    tracker.track('product_view', 'p-1', 1000);

    expect(createEventQueueStore().read(CONSUMER_A)).toMatchObject([{ productId: 'p-1' }]);
  });

  it('ROC-52: flush는 묶음 대기 없이 바로 보낸다', async () => {
    const { calls } = serve(() => ACCEPTED);

    tracker.track('product_view', 'p-1', 1000);
    await tracker.flush();

    expect(calls).toHaveLength(1);
    expect(queuedIds(CONSUMER_A)).toEqual([]);
  });
});

describe('공통 이벤트 전송 — 겹친 계기와 응답 형식 (ROC-52)', () => {
  it('ROC-52: 보내는 중에 online·pagehide·묶음 타이머가 겹쳐도 같은 이벤트 요청은 1개다', async () => {
    const { calls } = serve(() => ({ ...ACCEPTED, delayMs: 300 }));

    tracker.track('product_view', 'p-1', 1000);
    void tracker.flush();
    void tracker.flush();
    void tracker.flush();
    await vi.advanceTimersByTimeAsync(BATCH_DELAY_MS * 3);

    expect(calls).toHaveLength(1);
    expect(queuedIds(CONSUMER_A)).toEqual([]);
  });

  it('ROC-52: 2xx인데 응답 형식이 틀려도 서버가 받은 것으로 보고 큐에서 지운다', async () => {
    const { calls } = serve(() => ({ status: 202, data: { saved: 'x' } }));

    tracker.track('product_view', 'p-1', 1000);
    await runPastRetries();

    expect(calls).toHaveLength(1);
    expect(queuedIds(CONSUMER_A)).toEqual([]);
  });
});

describe('공통 이벤트 전송 — 재시도 실패 뒤 쉬는 시간 (ROC-52)', () => {
  /** 연결 실패로 처음 + 재시도 3회를 모두 쓰게 만든다. */
  async function failOnce() {
    tracker.track('product_view', 'p-1', 1000);
    await runPastRetries();
  }

  it(`ROC-52: 재시도까지 실패하면 ${STOP_COOLDOWN_MS}ms 동안 새 이벤트·50건 도달로는 보내지 않고 큐에만 넣는다`, async () => {
    let isDown = true;
    const { calls } = serve(() => (isDown ? 'network-error' : ACCEPTED));
    await failOnce();
    expect(calls).toHaveLength(4);

    isDown = false;
    for (let index = 0; index < MAX_BATCH_SIZE; index += 1) {
      tracker.track('impression', `p-${index}`, 1000);
    }
    await vi.advanceTimersByTimeAsync(BATCH_DELAY_MS * 5);

    expect(calls).toHaveLength(4);
    expect(queuedIds(CONSUMER_A)).toHaveLength(MAX_BATCH_SIZE + 1);
  });

  it('ROC-52: 쉬는 시간이 지나면 다음 이벤트로 다시 보낸다', async () => {
    let isDown = true;
    const { calls } = serve(() => (isDown ? 'network-error' : ACCEPTED));
    await failOnce();

    isDown = false;
    await vi.advanceTimersByTimeAsync(STOP_COOLDOWN_MS);
    tracker.track('product_view', 'p-2', 1000);
    await vi.advanceTimersByTimeAsync(BATCH_DELAY_MS);

    expect(calls).toHaveLength(5);
    expect(sentEvents(calls[4]).map((event) => event.productId)).toEqual(['p-1', 'p-2']);
    expect(queuedIds(CONSUMER_A)).toEqual([]);
  });

  it('ROC-52: 쉬는 시간이어도 flush(online·로그인·탭 숨김)는 바로 보낸다', async () => {
    let isDown = true;
    const { calls } = serve(() => (isDown ? 'network-error' : ACCEPTED));
    await failOnce();

    isDown = false;
    await tracker.flush();

    expect(calls).toHaveLength(5);
    expect(queuedIds(CONSUMER_A)).toEqual([]);
  });

  it('ROC-52: 429의 Retry-After(초)가 있으면 다음 시도를 그만큼 미룬다', async () => {
    const { calls } = serve((_call, index) =>
      index === 0
        ? {
            status: 429,
            data: errorBody('TOO_MANY_REQUESTS', '잠시 후'),
            headers: { 'Retry-After': '5' },
          }
        : ACCEPTED,
    );

    tracker.track('product_view', 'p-1', 1000);
    await vi.advanceTimersByTimeAsync(BATCH_DELAY_MS);
    expect(calls).toHaveLength(1);

    await vi.advanceTimersByTimeAsync(4999);
    expect(calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(calls).toHaveLength(2);
    expect(queuedIds(CONSUMER_A)).toEqual([]);
  });

  it('ROC-52: Retry-After가 쉬는 시간보다 길면 바로 멈추고 그 시간 동안 새 이벤트로는 보내지 않는다', async () => {
    const retryAfterSeconds = STOP_COOLDOWN_MS / 1000 + 30;
    let isLimited = true;
    const { calls } = serve(() =>
      isLimited
        ? {
            status: 429,
            data: errorBody('TOO_MANY_REQUESTS', '잠시 후'),
            headers: { 'Retry-After': String(retryAfterSeconds) },
          }
        : ACCEPTED,
    );

    tracker.track('product_view', 'p-1', 1000);
    await vi.advanceTimersByTimeAsync(BATCH_DELAY_MS);
    expect(calls).toHaveLength(1);

    isLimited = false;
    await vi.advanceTimersByTimeAsync(STOP_COOLDOWN_MS);
    tracker.track('product_view', 'p-2', 1000);
    await vi.advanceTimersByTimeAsync(BATCH_DELAY_MS);
    expect(calls).toHaveLength(1);

    await vi.advanceTimersByTimeAsync(retryAfterSeconds * 1000);
    tracker.track('product_view', 'p-3', 1000);
    await vi.advanceTimersByTimeAsync(BATCH_DELAY_MS);
    expect(calls).toHaveLength(2);
    expect(queuedIds(CONSUMER_A)).toEqual([]);
  });
});

describe('공통 이벤트 전송 — 테스트용 초기화 (ROC-52)', () => {
  it('ROC-52: reset은 묶음 타이머·쉬는 시간·진행 중 재시도를 버려 다음 테스트로 넘어가지 않게 한다', async () => {
    const { calls } = serve(() => 'network-error');
    tracker.track('product_view', 'p-1', 1000);
    await vi.advanceTimersByTimeAsync(BATCH_DELAY_MS);
    expect(calls).toHaveLength(1);

    tracker.reset();
    await runPastRetries();
    expect(calls).toHaveLength(1);

    tracker.track('product_view', 'p-2', 1000);
    tracker.reset();
    await runPastRetries();
    expect(calls).toHaveLength(1);
  });
});
