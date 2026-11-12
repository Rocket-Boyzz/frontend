import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, CLIENT_ERROR_CODES } from './apiError';
import {
  createResultQueueStore,
  deliverWorldCupResult,
  flushWorldCupResultQueue,
  MAX_QUEUED_RESULTS,
  RESULT_RETRY_DELAYS_MS,
} from './worldCupResultDelivery';
import type { WorldCupResult } from './worldCups';

/*
 * TC 시나리오 없음: ROC-297 — 소비자가 결승까지 마치면 우승 결과 1건을 한 번 보내고, 실패하면 3번 다시 보낸 뒤 임시 큐에 두었다가
 * 다시 보낸다. 화면은 멈추지 않는다(공통 ADR-070, 행동 이벤트와 같은 규칙).
 */

const OWNER = 'consumer-1';
const NETWORK_ERROR = new ApiError({
  status: null,
  code: CLIENT_ERROR_CODES.network,
  message: '연결 실패',
});
const SERVER_ERROR = new ApiError({ status: 500, code: 'INTERNAL_ERROR', message: '서버 오류' });
const BAD_REQUEST = new ApiError({ status: 400, code: 'INVALID_INPUT', message: '잘못된 요청' });
const RECEIPT = { saved: ['r-1'], duplicates: [] };

function result(id = 'r-1', occurredAt = '2026-11-12T01:00:00Z'): WorldCupResult {
  return { id, winnerProductId: 'p-1', occurredAt };
}

let storage: Storage;

beforeEach(() => {
  storage = window.localStorage;
  storage.clear();
});

function setup() {
  const store = createResultQueueStore(() => storage);
  const sleep = vi.fn<(ms: number) => Promise<void>>(() => Promise.resolve());
  return { store, sleep };
}

describe('deliverWorldCupResult', () => {
  it('ROC-297: 성공하면 한 번만 보내고 큐에 두지 않는다', async () => {
    const { store, sleep } = setup();
    const submitResult = vi.fn().mockResolvedValue(RECEIPT);

    const delivery = deliverWorldCupResult('cup-1', result(), {
      api: { submitResult },
      ownerId: OWNER,
      store,
      sleep,
    });

    await expect(delivery.completed).resolves.toBe('sent');
    expect(submitResult).toHaveBeenCalledTimes(1);
    expect(submitResult).toHaveBeenCalledWith('cup-1', result());
    expect(store.read(OWNER)).toEqual([]);
    expect(sleep).not.toHaveBeenCalled();
  });

  it('ROC-297: 실패하면 처음 1번 뒤 3번 더 보내고(대기 1·2·4초) 그래도 실패하면 임시 큐에 둔다', async () => {
    const { store, sleep } = setup();
    const submitResult = vi.fn().mockRejectedValue(NETWORK_ERROR);

    const delivery = deliverWorldCupResult('cup-1', result(), {
      api: { submitResult },
      ownerId: OWNER,
      store,
      sleep,
    });

    await expect(delivery.completed).resolves.toBe('queued');
    expect(submitResult).toHaveBeenCalledTimes(4);
    expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([...RESULT_RETRY_DELAYS_MS]);
    expect(store.read(OWNER)).toEqual([{ worldCupId: 'cup-1', result: result() }]);
  });

  it('ROC-297: 재시도하다 성공하면 큐에 두지 않는다', async () => {
    const { store, sleep } = setup();
    const submitResult = vi
      .fn()
      .mockRejectedValueOnce(SERVER_ERROR)
      .mockRejectedValueOnce(SERVER_ERROR)
      .mockResolvedValue(RECEIPT);

    const delivery = deliverWorldCupResult('cup-1', result(), {
      api: { submitResult },
      ownerId: OWNER,
      store,
      sleep,
    });

    await expect(delivery.completed).resolves.toBe('sent');
    expect(submitResult).toHaveBeenCalledTimes(3);
    expect(store.read(OWNER)).toEqual([]);
  });

  it('ROC-297: 다시 보내도 소용없는 4xx는 다시 보내지 않고 큐에도 두지 않는다', async () => {
    const { store, sleep } = setup();
    const submitResult = vi.fn().mockRejectedValue(BAD_REQUEST);

    const delivery = deliverWorldCupResult('cup-1', result(), {
      api: { submitResult },
      ownerId: OWNER,
      store,
      sleep,
    });

    await expect(delivery.completed).resolves.toBe('dropped');
    expect(submitResult).toHaveBeenCalledTimes(1);
    expect(store.read(OWNER)).toEqual([]);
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
      ownerId: OWNER,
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
      ownerId: null,
      store,
      sleep,
    });

    await expect(delivery.completed).resolves.toBe('queued');
    expect(storage.length).toBe(0);
  });
});

describe('임시 큐', () => {
  it('ROC-297: 계정별로 따로 두고 발생 시각 순으로 읽는다', () => {
    const { store } = setup();
    store.add(OWNER, { worldCupId: 'cup-1', result: result('r-2', '2026-11-12T02:00:00Z') });
    store.add(OWNER, { worldCupId: 'cup-1', result: result('r-1', '2026-11-12T01:00:00Z') });
    store.add('other', { worldCupId: 'cup-2', result: result('r-9') });

    expect(store.read(OWNER).map(({ result: { id } }) => id)).toEqual(['r-1', 'r-2']);
    expect(store.read('other').map(({ result: { id } }) => id)).toEqual(['r-9']);
  });

  it('ROC-297: 한도를 넘으면 오래된 것부터 지운다', () => {
    const { store } = setup();
    for (let index = 0; index < MAX_QUEUED_RESULTS + 2; index += 1) {
      const occurredAt = new Date(Date.UTC(2026, 10, 12, 0, index)).toISOString();
      store.add(OWNER, { worldCupId: 'cup-1', result: result(`r-${index}`, occurredAt) });
    }

    const ids = store.read(OWNER).map(({ result: { id } }) => id);
    expect(ids).toHaveLength(MAX_QUEUED_RESULTS);
    expect(ids[0]).toBe('r-2');
  });

  it('ROC-297: 저장소를 쓸 수 없어도 예외를 던지지 않는다', () => {
    const store = createResultQueueStore(() => {
      throw new Error('차단됨');
    });

    expect(() => store.add(OWNER, { worldCupId: 'cup-1', result: result() })).not.toThrow();
    expect(store.read(OWNER)).toEqual([]);
    expect(() => store.remove(OWNER, 'r-1')).not.toThrow();
  });
});

describe('flushWorldCupResultQueue', () => {
  it('ROC-297: 큐에 둔 결과를 다시 보내고 성공하면 지운다', async () => {
    const { store } = setup();
    store.add(OWNER, { worldCupId: 'cup-1', result: result('r-1') });
    store.add(OWNER, { worldCupId: 'cup-2', result: result('r-2', '2026-11-12T02:00:00Z') });
    const submitResult = vi.fn().mockResolvedValue(RECEIPT);

    await flushWorldCupResultQueue({ api: { submitResult }, ownerId: OWNER, store });

    expect(submitResult.mock.calls.map(([worldCupId]) => worldCupId)).toEqual(['cup-1', 'cup-2']);
    expect(store.read(OWNER)).toEqual([]);
  });

  it('ROC-297: 연결 실패를 만나면 멈추고 나머지는 큐에 남긴다', async () => {
    const { store } = setup();
    store.add(OWNER, { worldCupId: 'cup-1', result: result('r-1') });
    store.add(OWNER, { worldCupId: 'cup-2', result: result('r-2', '2026-11-12T02:00:00Z') });
    const submitResult = vi.fn().mockRejectedValue(NETWORK_ERROR);

    await flushWorldCupResultQueue({ api: { submitResult }, ownerId: OWNER, store });

    expect(submitResult).toHaveBeenCalledTimes(1);
    expect(store.read(OWNER)).toHaveLength(2);
  });

  it('ROC-297: 다시 보내도 소용없는 4xx는 그 결과만 버리고 다음을 보낸다', async () => {
    const { store } = setup();
    store.add(OWNER, { worldCupId: 'cup-1', result: result('r-1') });
    store.add(OWNER, { worldCupId: 'cup-2', result: result('r-2', '2026-11-12T02:00:00Z') });
    const submitResult = vi.fn().mockRejectedValueOnce(BAD_REQUEST).mockResolvedValue(RECEIPT);

    await flushWorldCupResultQueue({ api: { submitResult }, ownerId: OWNER, store });

    expect(submitResult).toHaveBeenCalledTimes(2);
    expect(store.read(OWNER)).toEqual([]);
  });

  it('ROC-297: 큐 주인이 없으면 아무것도 보내지 않는다(다른 계정의 결과를 지금 토큰으로 보내지 않는다)', async () => {
    const { store } = setup();
    store.add('other', { worldCupId: 'cup-1', result: result('r-1') });
    const submitResult = vi.fn().mockResolvedValue(RECEIPT);

    await flushWorldCupResultQueue({ api: { submitResult }, ownerId: null, store });
    await flushWorldCupResultQueue({ api: { submitResult }, ownerId: OWNER, store });

    expect(submitResult).not.toHaveBeenCalled();
    expect(store.read('other')).toHaveLength(1);
  });
});
