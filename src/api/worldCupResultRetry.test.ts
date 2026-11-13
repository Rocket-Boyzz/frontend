import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMutableAuthSource } from '../test/createMutableAuthSource';
import {
  createResultQueueStore,
  flushWorldCupResultQueue,
  startWorldCupResultRetry,
} from './worldCupResultDelivery';
import type { WorldCupResult } from './worldCups';

/*
 * TC 시나리오 없음: ROC-297 — 월드컵 우승 결과 임시 큐는 행동 이벤트처럼 소비자가 로그인 상태가 될 때, 연결이 돌아올 때(online),
 * 탭이 가려지거나 닫힐 때 다시 보낸다. 리스너는 한 번만 연결하고 해제하면 모두 풀린다. 같은 결과를 동시에 두 번 보내지 않는다.
 */

const OWNER = 'consumer-1';
const CONSUMER_STATE = {
  status: 'authenticated',
  role: 'consumer',
  profileComplete: true,
} as const;
const RECEIPT = { saved: [], duplicates: [] };

function result(id: string, occurredAt = '2026-11-12T01:00:00Z'): WorldCupResult {
  return { id, winnerProductId: 'p-1', occurredAt };
}

let stop: (() => void) | undefined;
let store: ReturnType<typeof createResultQueueStore>;

beforeEach(() => {
  window.localStorage.clear();
  store = createResultQueueStore();
  store.add(OWNER, { worldCupId: 'cup-1', result: result('r-1') });
});

afterEach(() => {
  stop?.();
  stop = undefined;
  vi.restoreAllMocks();
});

function start(options: Parameters<typeof startWorldCupResultRetry>[0] = {}) {
  const submitResult = vi.fn().mockResolvedValue(RECEIPT);
  const { source, setState } = createMutableAuthSource({ status: 'anonymous' });
  stop = startWorldCupResultRetry({
    source,
    api: { submitResult },
    getOwnerId: () => OWNER,
    store,
    ...options,
  });
  return { submitResult, setState };
}

async function settle() {
  await vi.waitFor(() => undefined);
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe('startWorldCupResultRetry', () => {
  it('ROC-297: 연결이 돌아오면(online) 큐에 남은 결과를 보낸다', async () => {
    const { submitResult } = start();
    expect(submitResult).not.toHaveBeenCalled();

    window.dispatchEvent(new Event('online'));
    await settle();

    expect(submitResult).toHaveBeenCalledWith('cup-1', result('r-1'));
    expect(store.read(OWNER)).toEqual([]);
  });

  it('ROC-297: 탭이 닫힐 때(pagehide)와 가려질 때(visibilitychange hidden)도 보낸다. 다시 보일 때는 보내지 않는다', async () => {
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    const { submitResult } = start();

    document.dispatchEvent(new Event('visibilitychange'));
    await settle();
    expect(submitResult).not.toHaveBeenCalled();

    visibility.mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    await settle();
    expect(submitResult).toHaveBeenCalledTimes(1);

    store.add(OWNER, { worldCupId: 'cup-2', result: result('r-2', '2026-11-12T02:00:00Z') });
    window.dispatchEvent(new Event('pagehide'));
    await settle();
    expect(submitResult).toHaveBeenCalledTimes(2);
  });

  it('ROC-297: 소비자가 로그인 상태가 되면 보내고, 비로그인·기업 상태로는 보내지 않는다', async () => {
    const { submitResult, setState } = start();

    setState({ status: 'authenticated', role: 'company' });
    setState({ status: 'anonymous' });
    await settle();
    expect(submitResult).not.toHaveBeenCalled();

    setState(CONSUMER_STATE);
    await settle();

    expect(submitResult).toHaveBeenCalledTimes(1);
  });

  it('ROC-297: 앱을 시작할 때 이미 로그인한 소비자면 남은 큐를 바로 보낸다', async () => {
    const submitResult = vi.fn().mockResolvedValue(RECEIPT);
    const { source } = createMutableAuthSource(CONSUMER_STATE);

    stop = startWorldCupResultRetry({
      source,
      api: { submitResult },
      getOwnerId: () => OWNER,
      store,
    });
    await settle();

    expect(submitResult).toHaveBeenCalledTimes(1);
  });

  it('ROC-297: 해제하면 리스너가 모두 풀려 이후 계기로는 보내지 않고, 등록한 만큼 해제한다', async () => {
    const addWindow = vi.spyOn(window, 'addEventListener');
    const removeWindow = vi.spyOn(window, 'removeEventListener');
    const addDocument = vi.spyOn(document, 'addEventListener');
    const removeDocument = vi.spyOn(document, 'removeEventListener');
    const { submitResult, setState } = start();
    const registered = [...addWindow.mock.calls, ...addDocument.mock.calls].map(([type]) => type);
    expect(registered.sort()).toEqual(['online', 'pagehide', 'visibilitychange']);

    stop?.();
    stop = undefined;

    const removed = [...removeWindow.mock.calls, ...removeDocument.mock.calls].map(
      ([type]) => type,
    );
    expect(removed.sort()).toEqual(registered.sort());
    window.dispatchEvent(new Event('online'));
    window.dispatchEvent(new Event('pagehide'));
    setState(CONSUMER_STATE);
    await settle();
    expect(submitResult).not.toHaveBeenCalled();
  });

  it('ROC-297: 계기가 겹쳐도(online·pagehide·로그인) 같은 결과를 동시에 두 번 보내지 않는다', async () => {
    let release: () => void = () => undefined;
    const submitResult = vi.fn(
      () =>
        new Promise<typeof RECEIPT>((resolve) => {
          release = () => resolve(RECEIPT);
        }),
    );
    const { setState } = start({ api: { submitResult } });

    window.dispatchEvent(new Event('online'));
    window.dispatchEvent(new Event('pagehide'));
    setState(CONSUMER_STATE);
    await settle();
    expect(submitResult).toHaveBeenCalledTimes(1);

    release();
    await settle();
    expect(store.read(OWNER)).toEqual([]);
    expect(submitResult).toHaveBeenCalledTimes(1);
  });
});

describe('flushWorldCupResultQueue 동시 호출', () => {
  it('ROC-297: 이미 보내는 중이면 같은 전송을 이어 받고 두 번 보내지 않는다', async () => {
    let release: () => void = () => undefined;
    const submitResult = vi.fn(
      () =>
        new Promise<typeof RECEIPT>((resolve) => {
          release = () => resolve(RECEIPT);
        }),
    );
    const options = { api: { submitResult }, getOwnerId: () => OWNER, store };

    const first = flushWorldCupResultQueue(options);
    const second = flushWorldCupResultQueue(options);
    release();
    await Promise.all([first, second]);

    expect(submitResult).toHaveBeenCalledTimes(1);
  });
});
