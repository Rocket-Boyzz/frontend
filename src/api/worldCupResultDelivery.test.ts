import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, CLIENT_ERROR_CODES } from './apiError';
import { RETRY_DELAYS_MS, STOP_COOLDOWN_MS } from './retryPolicy';
import {
  createResultQueueStore,
  deliverWorldCupResult,
  flushWorldCupResultQueue,
  MAX_QUEUED_RESULTS,
  MAX_RESULT_AGE_MS,
} from './worldCupResultDelivery';
import type { WorldCupResult } from './worldCups';

/*
 * TC 시나리오 없음: ROC-297 — 소비자가 결승까지 마치면 우승 결과 1건을 한 번 보내고, 실패하면 3번 다시 보낸 뒤 임시 큐에 두었다가
 * 다시 보낸다. 화면은 멈추지 않는다(공통 ADR-070). 임시 큐는 행동 이벤트와 같은 규칙이다(ADR 2026-10-30-behavior-event-delivery):
 * 먼저 큐에 넣고 보내며 성공하거나 버릴 4xx일 때만 지운다, 401·연결 실패는 큐에 남긴다, 계정이 바뀌면 멈춘다.
 */

const OWNER = 'consumer-1';
const NETWORK_ERROR = new ApiError({
  status: null,
  code: CLIENT_ERROR_CODES.network,
  message: '연결 실패',
});
const SERVER_ERROR = new ApiError({ status: 500, code: 'INTERNAL_ERROR', message: '서버 오류' });
const UNAUTHORIZED = new ApiError({ status: 401, code: 'UNAUTHORIZED', message: '로그인 필요' });
const FORBIDDEN = new ApiError({ status: 403, code: 'CONSUMER_ONLY', message: '소비자만 가능' });
const BAD_REQUEST = new ApiError({ status: 400, code: 'INVALID_INPUT', message: '잘못된 요청' });
const RECEIPT = { saved: ['r-1'], duplicates: [] };

function result(id = 'r-1', occurredAt = '2026-11-12T01:00:00Z'): WorldCupResult {
  return { id, winnerProductId: 'p-1', occurredAt };
}

function pendingIds(store: ReturnType<typeof createResultQueueStore>, owner = OWNER): string[] {
  return store.read(owner).map(({ result: { id } }) => id);
}

let storage: Storage;
let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  storage = window.localStorage;
  storage.clear();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  warn.mockRestore();
});

function setup() {
  const store = createResultQueueStore({ getStorage: () => storage });
  const sleep = vi.fn<(ms: number) => Promise<void>>(() => Promise.resolve());
  return { store, sleep };
}

describe('deliverWorldCupResult', () => {
  it('ROC-297: 성공하면 한 번만 보내고 큐에서 지운다', async () => {
    const { store, sleep } = setup();
    const submitResult = vi.fn().mockResolvedValue(RECEIPT);

    const delivery = deliverWorldCupResult('cup-1', result(), {
      api: { submitResult },
      getOwnerId: () => OWNER,
      store,
      sleep,
    });

    await expect(delivery.completed).resolves.toBe('sent');
    expect(submitResult).toHaveBeenCalledTimes(1);
    expect(submitResult).toHaveBeenCalledWith('cup-1', result());
    expect(pendingIds(store)).toEqual([]);
    expect(sleep).not.toHaveBeenCalled();
  });

  it('ROC-297: 보내기 전에 먼저 큐에 넣는다(보내는 동안 탭이 닫혀도 결과가 남는다)', async () => {
    const { store, sleep } = setup();
    let queuedWhileSending: string[] = [];
    const submitResult = vi.fn(() => {
      queuedWhileSending = pendingIds(store);
      return Promise.resolve(RECEIPT);
    });

    const delivery = deliverWorldCupResult('cup-1', result(), {
      api: { submitResult },
      getOwnerId: () => OWNER,
      store,
      sleep,
    });
    await delivery.completed;

    expect(queuedWhileSending).toEqual(['r-1']);
    expect(pendingIds(store)).toEqual([]);
  });

  it('ROC-297: 재시도 대기 중에도 큐에 남아 있다', async () => {
    const { store } = setup();
    let queuedWhileWaiting: string[] = [];
    const submitResult = vi.fn().mockRejectedValueOnce(SERVER_ERROR).mockResolvedValue(RECEIPT);
    const sleep = vi.fn((ms: number) => {
      void ms;
      queuedWhileWaiting = pendingIds(store);
      return Promise.resolve();
    });

    const delivery = deliverWorldCupResult('cup-1', result(), {
      api: { submitResult },
      getOwnerId: () => OWNER,
      store,
      sleep,
    });

    await expect(delivery.completed).resolves.toBe('sent');
    expect(queuedWhileWaiting).toEqual(['r-1']);
    expect(pendingIds(store)).toEqual([]);
  });

  it('ROC-297: 실패하면 처음 1번 뒤 3번 더 보내고(대기 1·2·4초) 그래도 실패하면 큐에 남긴다', async () => {
    const { store, sleep } = setup();
    const submitResult = vi.fn().mockRejectedValue(NETWORK_ERROR);

    const delivery = deliverWorldCupResult('cup-1', result(), {
      api: { submitResult },
      getOwnerId: () => OWNER,
      store,
      sleep,
    });

    await expect(delivery.completed).resolves.toBe('queued');
    expect(submitResult).toHaveBeenCalledTimes(4);
    expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([...RETRY_DELAYS_MS]);
    expect(store.read(OWNER)).toEqual([{ worldCupId: 'cup-1', result: result() }]);
    expect(warn).toHaveBeenCalled();
  });

  it('ROC-297: 401은 버리지 않고 큐에 남겨 다음 계기에 다시 보낸다(행동 이벤트와 같다)', async () => {
    const { store, sleep } = setup();
    const submitResult = vi.fn().mockRejectedValue(UNAUTHORIZED);

    const delivery = deliverWorldCupResult('cup-1', result(), {
      api: { submitResult },
      getOwnerId: () => OWNER,
      store,
      sleep,
    });

    await expect(delivery.completed).resolves.toBe('queued');
    // 401은 apiClient가 이미 토큰을 갱신해 다시 보낸 뒤라 여기서 또 재시도하지 않는다.
    expect(submitResult).toHaveBeenCalledTimes(1);
    expect(pendingIds(store)).toEqual(['r-1']);
  });

  it('ROC-297: 다시 보내도 소용없는 4xx는 다시 보내지 않고 큐에서도 지운다', async () => {
    const { store, sleep } = setup();
    const submitResult = vi.fn().mockRejectedValue(BAD_REQUEST);

    const delivery = deliverWorldCupResult('cup-1', result(), {
      api: { submitResult },
      getOwnerId: () => OWNER,
      store,
      sleep,
    });

    await expect(delivery.completed).resolves.toBe('dropped');
    expect(submitResult).toHaveBeenCalledTimes(1);
    expect(pendingIds(store)).toEqual([]);
  });

  it('ROC-297: 403(소비자 아님·탈퇴)은 그 계정의 큐 전체를 비운다', async () => {
    const { store, sleep } = setup();
    store.add(OWNER, { worldCupId: 'cup-0', result: result('r-0', '2026-11-11T01:00:00Z') });
    const submitResult = vi.fn().mockRejectedValue(FORBIDDEN);

    const delivery = deliverWorldCupResult('cup-1', result(), {
      api: { submitResult },
      getOwnerId: () => OWNER,
      store,
      sleep,
    });

    await expect(delivery.completed).resolves.toBe('dropped');
    expect(pendingIds(store)).toEqual([]);
  });

  it('ROC-297: 2xx인데 응답 모양만 틀려도 서버가 받은 것으로 보고 성공 처리한다', async () => {
    const { store, sleep } = setup();
    const unexpected = new ApiError({
      status: 202,
      code: CLIENT_ERROR_CODES.unexpectedResponse,
      message: '응답 형식',
    });
    const submitResult = vi.fn().mockRejectedValue(unexpected);

    const delivery = deliverWorldCupResult('cup-1', result(), {
      api: { submitResult },
      getOwnerId: () => OWNER,
      store,
      sleep,
    });

    await expect(delivery.completed).resolves.toBe('sent');
    expect(submitResult).toHaveBeenCalledTimes(1);
    expect(pendingIds(store)).toEqual([]);
  });

  it('ROC-297: 재시도를 기다리는 사이 다른 계정으로 바뀌면 보내지 않고 멈춘다(큐는 그대로)', async () => {
    const { store } = setup();
    let currentOwner: string | null = OWNER;
    const submitResult = vi.fn().mockRejectedValue(SERVER_ERROR);
    const sleep = vi.fn((ms: number) => {
      void ms;
      currentOwner = 'consumer-2';
      return Promise.resolve();
    });

    const delivery = deliverWorldCupResult('cup-1', result(), {
      api: { submitResult },
      getOwnerId: () => currentOwner,
      store,
      sleep,
    });

    await expect(delivery.completed).resolves.toBe('stopped');
    expect(submitResult).toHaveBeenCalledTimes(1);
    expect(pendingIds(store)).toEqual(['r-1']);
    expect(pendingIds(store, 'consumer-2')).toEqual([]);
  });

  it('ROC-297: 로그아웃한 사이 재시도 차례가 오면 보내지 않고 큐에 남긴다', async () => {
    const { store } = setup();
    let currentOwner: string | null = OWNER;
    const submitResult = vi.fn().mockRejectedValue(SERVER_ERROR);
    const sleep = vi.fn((ms: number) => {
      void ms;
      currentOwner = null;
      return Promise.resolve();
    });

    const delivery = deliverWorldCupResult('cup-1', result(), {
      api: { submitResult },
      getOwnerId: () => currentOwner,
      store,
      sleep,
    });

    await expect(delivery.completed).resolves.toBe('stopped');
    expect(submitResult).toHaveBeenCalledTimes(1);
    expect(pendingIds(store)).toEqual(['r-1']);
  });

  it('ROC-297: 429의 Retry-After가 더 길면 그만큼 기다리고, 30초보다 길면 기다리지 않고 큐에 남긴다', async () => {
    const { store, sleep } = setup();
    const tooMany = new ApiError({
      status: 429,
      code: 'TOO_MANY_REQUESTS',
      message: '요청 초과',
      retryAfterMs: 5000,
    });
    const submitResult = vi.fn().mockRejectedValueOnce(tooMany).mockResolvedValue(RECEIPT);

    await deliverWorldCupResult('cup-1', result(), {
      api: { submitResult },
      getOwnerId: () => OWNER,
      store,
      sleep,
    }).completed;

    expect(sleep).toHaveBeenCalledWith(5000);

    const tooLong = new ApiError({
      status: 429,
      code: 'TOO_MANY_REQUESTS',
      message: '요청 초과',
      retryAfterMs: STOP_COOLDOWN_MS + 1,
    });
    const submitLong = vi.fn().mockRejectedValue(tooLong);
    sleep.mockClear();

    const delivery = deliverWorldCupResult('cup-1', result('r-2'), {
      api: { submitResult: submitLong },
      getOwnerId: () => OWNER,
      store,
      sleep,
    });

    await expect(delivery.completed).resolves.toBe('queued');
    expect(submitLong).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();
    expect(pendingIds(store)).toEqual(['r-2']);
  });

  it('ROC-297: firstAttempt는 첫 요청이 실패로 끝나도 재시도를 기다리지 않고 이행한다', async () => {
    const { store } = setup();
    const submitResult = vi.fn().mockRejectedValue(SERVER_ERROR);
    let releaseSleep: () => void = () => undefined;
    const sleep = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          releaseSleep = resolve;
        }),
    );

    const delivery = deliverWorldCupResult('cup-1', result(), {
      api: { submitResult },
      getOwnerId: () => OWNER,
      store,
      sleep,
    });

    await delivery.firstAttempt;
    expect(submitResult).toHaveBeenCalledTimes(1);
    releaseSleep();
  });

  it('ROC-297: 로그인한 소비자가 아니면(큐 주인 없음) 큐에 두지 않는다', async () => {
    const { store, sleep } = setup();
    const submitResult = vi.fn().mockRejectedValue(NETWORK_ERROR);

    const delivery = deliverWorldCupResult('cup-1', result(), {
      api: { submitResult },
      getOwnerId: () => null,
      store,
      sleep,
    });

    await expect(delivery.completed).resolves.toBe('dropped');
    expect(storage.length).toBe(0);
  });
});

describe('임시 큐', () => {
  it('ROC-297: 계정별로 따로 두고 발생 시각 순으로 읽는다', () => {
    const { store } = setup();
    store.add(OWNER, { worldCupId: 'cup-1', result: result('r-2', '2026-11-12T02:00:00Z') });
    store.add(OWNER, { worldCupId: 'cup-1', result: result('r-1', '2026-11-12T01:00:00Z') });
    store.add('other', { worldCupId: 'cup-2', result: result('r-9') });

    expect(pendingIds(store)).toEqual(['r-1', 'r-2']);
    expect(pendingIds(store, 'other')).toEqual(['r-9']);
  });

  it('ROC-297: 한도를 넘으면 오래된 것부터 지운다', () => {
    const { store } = setup();
    for (let index = 0; index < MAX_QUEUED_RESULTS + 2; index += 1) {
      const occurredAt = new Date(Date.UTC(2026, 10, 12, 0, index)).toISOString();
      store.add(OWNER, { worldCupId: 'cup-1', result: result(`r-${index}`, occurredAt) });
    }

    const ids = pendingIds(store);
    expect(ids).toHaveLength(MAX_QUEUED_RESULTS);
    expect(ids[0]).toBe('r-2');
  });

  it('ROC-297: 발생 후 7일이 지난 결과는 읽을 때 버린다', () => {
    const now = Date.parse('2026-11-20T00:00:00Z');
    const store = createResultQueueStore({ getStorage: () => storage, now: () => now });
    store.add(OWNER, {
      worldCupId: 'cup-1',
      result: result('old', new Date(now - MAX_RESULT_AGE_MS - 1000).toISOString()),
    });
    store.add(OWNER, {
      worldCupId: 'cup-1',
      result: result('fresh', new Date(now - 1000).toISOString()),
    });

    expect(pendingIds(store)).toEqual(['fresh']);
    expect(storage.length).toBe(1);
  });

  it('ROC-297: 저장소를 쓸 수 없으면 메모리에 두고 읽을 수 있으며 경고는 한 번만 남긴다', () => {
    const store = createResultQueueStore({
      getStorage: () => {
        throw new Error('차단됨');
      },
    });

    expect(() => store.add(OWNER, { worldCupId: 'cup-1', result: result('r-1') })).not.toThrow();
    store.add(OWNER, { worldCupId: 'cup-1', result: result('r-2', '2026-11-12T02:00:00Z') });

    expect(pendingIds(store)).toEqual(['r-1', 'r-2']);
    store.remove(OWNER, 'r-1');
    expect(pendingIds(store)).toEqual(['r-2']);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('ROC-297: 저장 중 예외(용량 초과)가 나도 던지지 않고 메모리에 두며 경고를 한 번 남긴다', () => {
    const failing = {
      get length() {
        return 0;
      },
      key: () => null,
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {
        throw new Error('차단됨');
      },
    } as unknown as Storage;
    const store = createResultQueueStore({ getStorage: () => failing });

    expect(() => store.add(OWNER, { worldCupId: 'cup-1', result: result('r-1') })).not.toThrow();
    expect(() => store.remove(OWNER, 'r-1')).not.toThrow();

    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe('flushWorldCupResultQueue', () => {
  it('ROC-297: 큐에 둔 결과를 다시 보내고 성공하면 지운다', async () => {
    const { store } = setup();
    store.add(OWNER, { worldCupId: 'cup-1', result: result('r-1') });
    store.add(OWNER, { worldCupId: 'cup-2', result: result('r-2', '2026-11-12T02:00:00Z') });
    const submitResult = vi.fn().mockResolvedValue(RECEIPT);

    await flushWorldCupResultQueue({ api: { submitResult }, getOwnerId: () => OWNER, store });

    expect(submitResult.mock.calls.map(([worldCupId]) => worldCupId)).toEqual(['cup-1', 'cup-2']);
    expect(pendingIds(store)).toEqual([]);
  });

  it('ROC-297: 연결 실패·401을 만나면 멈추고 나머지는 큐에 남긴다', async () => {
    for (const error of [NETWORK_ERROR, UNAUTHORIZED]) {
      storage.clear();
      const { store } = setup();
      store.add(OWNER, { worldCupId: 'cup-1', result: result('r-1') });
      store.add(OWNER, { worldCupId: 'cup-2', result: result('r-2', '2026-11-12T02:00:00Z') });
      const submitResult = vi.fn().mockRejectedValue(error);

      await flushWorldCupResultQueue({ api: { submitResult }, getOwnerId: () => OWNER, store });

      expect(submitResult).toHaveBeenCalledTimes(1);
      expect(pendingIds(store)).toEqual(['r-1', 'r-2']);
    }
  });

  it('ROC-297: 다시 보내도 소용없는 4xx는 그 결과만 버리고 다음을 보낸다', async () => {
    const { store } = setup();
    store.add(OWNER, { worldCupId: 'cup-1', result: result('r-1') });
    store.add(OWNER, { worldCupId: 'cup-2', result: result('r-2', '2026-11-12T02:00:00Z') });
    const submitResult = vi.fn().mockRejectedValueOnce(BAD_REQUEST).mockResolvedValue(RECEIPT);

    await flushWorldCupResultQueue({ api: { submitResult }, getOwnerId: () => OWNER, store });

    expect(submitResult).toHaveBeenCalledTimes(2);
    expect(pendingIds(store)).toEqual([]);
  });

  it('ROC-297: 항목마다 보내기 전에 지금 소비자가 큐 주인인지 확인하고, 바뀌었으면 멈춘다(큐는 그대로)', async () => {
    const { store } = setup();
    store.add(OWNER, { worldCupId: 'cup-1', result: result('r-1') });
    store.add(OWNER, { worldCupId: 'cup-2', result: result('r-2', '2026-11-12T02:00:00Z') });
    let currentOwner: string | null = OWNER;
    const submitResult = vi.fn(() => {
      currentOwner = 'consumer-2';
      return Promise.resolve(RECEIPT);
    });

    await flushWorldCupResultQueue({
      api: { submitResult },
      getOwnerId: () => currentOwner,
      store,
    });

    expect(submitResult).toHaveBeenCalledTimes(1);
    // 첫 항목은 보냈고, 계정이 바뀐 뒤의 둘째는 보내지 않고 남긴다.
    expect(pendingIds(store)).toEqual(['r-2']);
  });

  it('ROC-297: 403이면 그 계정의 큐 전체를 비운다', async () => {
    const { store } = setup();
    store.add(OWNER, { worldCupId: 'cup-1', result: result('r-1') });
    store.add(OWNER, { worldCupId: 'cup-2', result: result('r-2', '2026-11-12T02:00:00Z') });
    const submitResult = vi.fn().mockRejectedValue(FORBIDDEN);

    await flushWorldCupResultQueue({ api: { submitResult }, getOwnerId: () => OWNER, store });

    expect(submitResult).toHaveBeenCalledTimes(1);
    expect(pendingIds(store)).toEqual([]);
  });

  it('ROC-297: 큐 주인이 없으면 아무것도 보내지 않는다(다른 계정의 결과를 지금 토큰으로 보내지 않는다)', async () => {
    const { store } = setup();
    store.add('other', { worldCupId: 'cup-1', result: result('r-1') });
    const submitResult = vi.fn().mockResolvedValue(RECEIPT);

    await flushWorldCupResultQueue({ api: { submitResult }, getOwnerId: () => null, store });
    await flushWorldCupResultQueue({ api: { submitResult }, getOwnerId: () => OWNER, store });

    expect(submitResult).not.toHaveBeenCalled();
    expect(pendingIds(store, 'other')).toEqual(['r-1']);
  });
});
