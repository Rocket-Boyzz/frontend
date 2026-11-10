import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BehaviorEvent } from '../../api/events';
import { clearSession, signIn } from '../../auth/session';
import { createEventQueueStore } from '../../events/eventQueueStore';
import { resetEventTrackerForTest, startEventTracker } from '../../events/trackEvent';
import { makeAccessToken } from '../../test/accessTokens';
import { mockApi, type MockApiCall } from '../../test/mockApi';
import { renderWithRoute, TEST_AUTH_STATES } from '../../test/renderWithRoute';

/*
 * ROC-76 장보기 목록 노출 이벤트가 실제 전송 모듈(묶음·큐)을 거쳐 POST /events로 나가는지 확인한다.
 * 묶음 대기(1초)를 기다리지 않도록 탭을 가리는 계기(pagehide)로 바로 보낸다.
 */

const CONSUMER = 'consumer-a';

function item(id: string, price: number) {
  return {
    id,
    productType: 'existing',
    categoryId: 1,
    name: `상품 ${id}`,
    price,
    unitLabel: '1개',
    imageUrl: '',
  };
}

let server: ReturnType<typeof mockApi> | undefined;
let stopTracker: (() => void) | undefined;

function eventCalls(): MockApiCall[] {
  return server?.calls.filter((call) => call.method === 'POST' && call.url === '/events') ?? [];
}

function sentEvents(): BehaviorEvent[] {
  return eventCalls().flatMap((call) => (call.body as { events: BehaviorEvent[] }).events);
}

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  clearSession();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  signIn({
    role: 'consumer',
    accessToken: makeAccessToken({ role: 'consumer', sub: CONSUMER }),
    profileComplete: true,
    consumer: { id: CONSUMER, nickname: '소비자', ageGroup: '20s', gender: 'female' },
  });
  server = mockApi((call) => {
    if (call.method === 'POST' && call.url === '/events') {
      return { status: 202, data: { saved: [], duplicates: [] } };
    }
    return {
      status: 200,
      data: { items: [item('p-1', 4500), item('p-2', 3200)], nextCursor: null },
    };
  });
  stopTracker = startEventTracker();
});

afterEach(() => {
  stopTracker?.();
  stopTracker = undefined;
  resetEventTrackerForTest();
  clearSession();
  server?.restore();
  server = undefined;
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.restoreAllMocks();
});

describe('장보기 목록 노출 이벤트 전송 (ROC-76)', () => {
  it('ROC-76: 그려진 상품의 impression이 id·eventType·productId·presentedPrice·occurredAt 5개 필드로 POST /events에 한 번 나간다', async () => {
    renderWithRoute('/shop', TEST_AUTH_STATES.consumerComplete);
    await screen.findByRole('link', { name: /상품 p-1/ });

    fireEvent(window, new Event('pagehide'));
    await waitFor(() => expect(eventCalls()).toHaveLength(1));

    expect(sentEvents()).toMatchObject([
      { eventType: 'impression', productId: 'p-1', presentedPrice: 4500 },
      { eventType: 'impression', productId: 'p-2', presentedPrice: 3200 },
    ]);
    expect(Object.keys(sentEvents()[0]).sort()).toEqual([
      'eventType',
      'id',
      'occurredAt',
      'presentedPrice',
      'productId',
    ]);
    await waitFor(() => expect(createEventQueueStore().read(CONSUMER)).toEqual([]));
  });

  it('ROC-76: 화면을 다시 열어도(새로고침) 같은 상품의 impression은 다시 보내지 않는다', async () => {
    const first = renderWithRoute('/shop', TEST_AUTH_STATES.consumerComplete);
    await screen.findByRole('link', { name: /상품 p-1/ });
    fireEvent(window, new Event('pagehide'));
    await waitFor(() => expect(eventCalls()).toHaveLength(1));
    first.unmount();

    renderWithRoute('/shop', TEST_AUTH_STATES.consumerComplete);
    await screen.findByRole('link', { name: /상품 p-1/ });
    expect(createEventQueueStore().read(CONSUMER)).toEqual([]);
    fireEvent(window, new Event('pagehide'));
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(eventCalls()).toHaveLength(1);
  });
});
