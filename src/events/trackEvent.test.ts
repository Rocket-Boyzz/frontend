import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BehaviorEvent } from '../api/events';
import { clearSession, signIn } from '../auth/session';
import { mockApi, type MockApiCall, type MockApiReply } from '../test/mockApi';
import { makeAccessToken } from '../test/accessTokens';
import { createEventQueueStore } from './eventQueueStore';
import { BATCH_DELAY_MS, RETRY_DELAYS_MS } from './eventTracker';
import {
  getTrackingConsumerId,
  resetEventTrackerForTest,
  startEventTracker,
  trackEvent,
  trackEvents,
} from './trackEvent';

const CONSUMER_A = 'consumer-a';
const CONSUMER_B = 'consumer-b';
const ACCEPTED: MockApiReply = { status: 202, data: { saved: [], duplicates: [] } };

let server: ReturnType<typeof mockApi> | undefined;
let stopTracker: (() => void) | undefined;

function signInConsumer(id: string) {
  signIn({
    role: 'consumer',
    accessToken: makeAccessToken({ role: 'consumer', sub: id }),
    profileComplete: true,
    consumer: { id, nickname: '소비자', ageGroup: '20s', gender: 'female' },
  });
}

function sentProductIds(calls: MockApiCall[]): string[] {
  return calls.flatMap((call) =>
    (call.body as { events: BehaviorEvent[] }).events.map((event) => event.productId),
  );
}

function queuedProductIds(owner: string): string[] {
  return createEventQueueStore()
    .read(owner)
    .map((event) => event.productId);
}

async function runPastRetries() {
  await vi.advanceTimersByTimeAsync(
    BATCH_DELAY_MS + RETRY_DELAYS_MS.reduce((sum, delay) => sum + delay, 0) + 100,
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  window.localStorage.clear();
  clearSession();
});

afterEach(async () => {
  stopTracker?.();
  stopTracker = undefined;
  clearSession();
  // 이 테스트가 남긴 묶음 대기·재시도·쉬는 시간이 다음 테스트로 넘어가지 않게 한다.
  resetEventTrackerForTest();
  await vi.runOnlyPendingTimersAsync();
  server?.restore();
  server = undefined;
  vi.useRealTimers();
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe('trackEvent — 로그인 상태와 연결 (ROC-52)', () => {
  it('ROC-52: 로그인한 소비자의 이벤트를 그 소비자 큐에 두었다가 보낸다', async () => {
    const { calls } = (server = mockApi(() => ACCEPTED));
    signInConsumer(CONSUMER_A);

    trackEvent('product_view', 'p-1', 4500);
    expect(queuedProductIds(CONSUMER_A)).toEqual(['p-1']);
    await vi.advanceTimersByTimeAsync(BATCH_DELAY_MS);

    expect(sentProductIds(calls)).toEqual(['p-1']);
    expect(queuedProductIds(CONSUMER_A)).toEqual([]);
  });

  it.each([
    ['비로그인', () => clearSession()],
    [
      '기업',
      () =>
        signIn({
          role: 'company',
          accessToken: makeAccessToken({ role: 'company' }),
          company: { id: 'c-1' },
        }),
    ],
    [
      '운영자',
      () =>
        signIn({
          role: 'operator',
          accessToken: makeAccessToken({ role: 'operator' }),
          operator: { id: 'o-1' },
        }),
    ],
  ])('ROC-52: %s 이면 만들지도 보내지도 않는다', async (_, arrange) => {
    const { calls } = (server = mockApi(() => ACCEPTED));
    arrange();

    trackEvent('product_view', 'p-1', 4500);
    await vi.advanceTimersByTimeAsync(BATCH_DELAY_MS * 2);

    expect(calls).toHaveLength(0);
    expect(window.localStorage.length).toBe(0);
  });

  it('ROC-52: 로그아웃해도 큐는 그 계정에 남고, 같은 계정으로 다시 로그인하면 보낸다(다른 계정으로는 보내지 않음)', async () => {
    let isDown = true;
    const { calls } = (server = mockApi(() => (isDown ? 'network-error' : ACCEPTED)));
    stopTracker = startEventTracker();
    signInConsumer(CONSUMER_A);
    trackEvent('product_view', 'p-a', 4500);
    await runPastRetries();
    expect(queuedProductIds(CONSUMER_A)).toEqual(['p-a']);

    clearSession({ role: 'consumer', reason: 'logout' });
    isDown = false;
    calls.length = 0;
    signInConsumer(CONSUMER_B);
    await vi.advanceTimersByTimeAsync(BATCH_DELAY_MS);
    expect(calls).toHaveLength(0);
    expect(queuedProductIds(CONSUMER_A)).toEqual(['p-a']);

    clearSession({ role: 'consumer', reason: 'logout' });
    signInConsumer(CONSUMER_A);
    await vi.advanceTimersByTimeAsync(0);

    expect(sentProductIds(calls)).toEqual(['p-a']);
    expect(queuedProductIds(CONSUMER_A)).toEqual([]);
  });

  it('ROC-52: 앱을 시작할 때 이미 로그인한 소비자면 남은 큐를 보낸다', async () => {
    const { calls } = (server = mockApi(() => ACCEPTED));
    signInConsumer(CONSUMER_A);
    createEventQueueStore().append(CONSUMER_A, [
      {
        id: 'e-1',
        eventType: 'product_view',
        productId: 'p-left',
        presentedPrice: 4500,
        occurredAt: new Date().toISOString(),
      },
    ]);

    stopTracker = startEventTracker();
    await vi.advanceTimersByTimeAsync(0);

    expect(sentProductIds(calls)).toEqual(['p-left']);
  });

  it('ROC-52: 연결이 돌아오면(online) 남은 큐를 바로 보낸다', async () => {
    let isDown = true;
    const { calls } = (server = mockApi(() => (isDown ? 'network-error' : ACCEPTED)));
    stopTracker = startEventTracker();
    signInConsumer(CONSUMER_A);
    trackEvent('product_view', 'p-1', 4500);
    await runPastRetries();
    expect(queuedProductIds(CONSUMER_A)).toEqual(['p-1']);

    isDown = false;
    calls.length = 0;
    window.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(0);

    expect(sentProductIds(calls)).toEqual(['p-1']);
    expect(queuedProductIds(CONSUMER_A)).toEqual([]);
  });

  it('ROC-52: 탭이 가려지거나 닫힐 때(pagehide) 묶음 대기 없이 바로 보내고, 보내지 못해도 큐에 남아 있다', async () => {
    const { calls } = (server = mockApi(() => ({ ...ACCEPTED, delayMs: 10_000 })));
    stopTracker = startEventTracker();
    signInConsumer(CONSUMER_A);

    trackEvent('product_view', 'p-1', 4500);
    window.dispatchEvent(new Event('pagehide'));
    await vi.advanceTimersByTimeAsync(0);

    expect(calls).toHaveLength(1);
    // 응답 전에 탭이 닫혀도 다음 방문에 보낼 수 있게 큐에 있다.
    expect(queuedProductIds(CONSUMER_A)).toEqual(['p-1']);
  });

  it('ROC-52: 해제하면 online·로그인 변화에 더 반응하지 않는다', async () => {
    const { calls } = (server = mockApi(() => ACCEPTED));
    createEventQueueStore().append(CONSUMER_A, [
      {
        id: 'e-1',
        eventType: 'product_view',
        productId: 'p-left',
        presentedPrice: 4500,
        occurredAt: new Date().toISOString(),
      },
    ]);
    startEventTracker()();

    signInConsumer(CONSUMER_A);
    window.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(0);

    expect(calls).toHaveLength(0);
  });
});

describe('trackEvents — 여러 건 넣기와 기록 대상 (ROC-76)', () => {
  it('ROC-76: 로그인한 소비자의 여러 상품을 한 번에 그 소비자 큐에 두었다가 한 요청으로 보낸다', async () => {
    const { calls } = (server = mockApi(() => ACCEPTED));
    signInConsumer(CONSUMER_A);

    trackEvents('impression', [
      { productId: 'p-1', presentedPrice: 4500 },
      { productId: 'p-2', presentedPrice: 3200 },
    ]);
    expect(queuedProductIds(CONSUMER_A)).toEqual(['p-1', 'p-2']);
    await vi.advanceTimersByTimeAsync(BATCH_DELAY_MS);

    expect(calls).toHaveLength(1);
    expect(sentProductIds(calls)).toEqual(['p-1', 'p-2']);
    expect(queuedProductIds(CONSUMER_A)).toEqual([]);
  });

  it.each([
    ['비로그인', () => clearSession()],
    [
      '기업',
      () =>
        signIn({
          role: 'company',
          accessToken: makeAccessToken({ role: 'company' }),
          company: { id: 'c-1' },
        }),
    ],
    [
      '운영자',
      () =>
        signIn({
          role: 'operator',
          accessToken: makeAccessToken({ role: 'operator' }),
          operator: { id: 'o-1' },
        }),
    ],
  ])('ROC-76: %s 이면 만들지도 보내지도 않는다', async (_, arrange) => {
    const { calls } = (server = mockApi(() => ACCEPTED));
    arrange();

    trackEvents('impression', [{ productId: 'p-1', presentedPrice: 4500 }]);
    await vi.advanceTimersByTimeAsync(BATCH_DELAY_MS * 2);

    expect(calls).toHaveLength(0);
    expect(window.localStorage.length).toBe(0);
  });

  it('ROC-76: getTrackingConsumerId는 로그인한 소비자의 id만 돌려준다', () => {
    expect(getTrackingConsumerId()).toBeNull();
    signInConsumer(CONSUMER_A);
    expect(getTrackingConsumerId()).toBe(CONSUMER_A);
    signIn({
      role: 'operator',
      accessToken: makeAccessToken({ role: 'operator' }),
      operator: { id: 'o-1' },
    });
    expect(getTrackingConsumerId()).toBeNull();
  });
});
