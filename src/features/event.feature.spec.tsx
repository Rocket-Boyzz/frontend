import { describeFeature, loadFeature, type StepTest } from '@amiceli/vitest-cucumber';
import { cleanup, screen } from '@testing-library/react';
import { expect, vi } from 'vitest';
import { CATEGORIES_QUERY_KEY } from '../api/categories';
import type { BehaviorEvent } from '../api/events';
import { clearSession, signIn } from '../auth/session';
import { createStaticAuthSource } from '../auth/staticAuthSource';
import { createEventQueueStore } from '../events/eventQueueStore';
import { BATCH_DELAY_MS, RETRY_DELAYS_MS } from '../events/eventTracker';
import { resetEventTrackerForTest, startEventTracker } from '../events/trackEvent';
import { SHOP_CATEGORY_MOCKS } from '../pages/shop/categoryMocks';
import { productDetailQueryKey } from '../pages/shop/productQueryKeys';
import { makeAccessToken } from '../test/accessTokens';
import { errorBody, mockApi, type MockApiCall, type MockApiReply } from '../test/mockApi';
import {
  createTestQueryClient,
  renderWithRouteSource,
  TEST_AUTH_STATES,
} from '../test/renderWithRoute';

const feature = await loadFeature('./event.feature');

const CONSUMER_ID = 'consumer-1';
const PRODUCT_A_ID = '0b7c6f4e-1d2a-4c3b-9e8f-7a6b5c4d3e2f';

/** 임시 큐에 미리 넣는 이벤트 ID. 이름(E1·E2·E3)은 `.feature` 안에서 구분용이라 고정 uuid로 대응시킨다. */
const EVENT_IDS: Record<string, string> = {
  E1: '5d0f1c9a-2b3e-4f60-8a71-9b2c3d4e5f60',
  E2: '6e1a2d0b-3c4f-4071-9b82-0c3d4e5f6071',
  E3: '7f2b3e1c-4d50-4182-8c93-1d4e5f607182',
};

/** `.feature`의 실패 이름 → 이벤트 수집 API(POST /events)의 응답. */
const FAILURES: Record<string, MockApiReply> = {
  '연결 실패': 'network-error',
  '503 응답': { status: 503, data: errorBody('SERVICE_UNAVAILABLE', '잠시 후 다시 시도해 주세요') },
};

const ACCEPTED: MockApiReply = { status: 202, data: { saved: [], duplicates: [] } };

function lookup<T>(table: Record<string, T>, key: string): T {
  const value = table[key];
  if (value === undefined) throw new Error(`연결 코드에 없는 값: ${key}`);
  return value;
}

/** '3,000' → 3000 */
function parseWon(text: string): number {
  const amount = Number(text.replaceAll(',', ''));
  if (!Number.isInteger(amount)) throw new Error(`금액이 아님: ${text}`);
  return amount;
}

function sentEvents(calls: readonly MockApiCall[]): BehaviorEvent[] {
  return calls
    .filter((call) => call.url === '/events')
    .flatMap((call) => (call.body as { events: BehaviorEvent[] }).events);
}

function queuedEvents(): BehaviorEvent[] {
  return createEventQueueStore().read(CONSUMER_ID);
}

function makeQueuedEvent(id: string, price: number): BehaviorEvent {
  return {
    id,
    eventType: 'product_view',
    productId: PRODUCT_A_ID,
    presentedPrice: price,
    occurredAt: new Date().toISOString(),
  };
}

describeFeature(feature, ({ AfterEachScenario, Background, Scenario, ScenarioOutline }) => {
  let productPrice = 0;
  let eventReply: MockApiReply | ((call: MockApiCall, index: number) => MockApiReply) = ACCEPTED;
  let server: ReturnType<typeof mockApi> | undefined;
  const stops: (() => void)[] = [];

  AfterEachScenario(() => {
    cleanup();
    for (const stop of stops.splice(0)) stop();
    server?.restore();
    server = undefined;
    resetEventTrackerForTest();
    clearSession();
    window.localStorage.clear();
    vi.useRealTimers();
    eventReply = ACCEPTED;
  });

  Background(({ Given, And }) => {
    // 재시도 대기(1·2·4초)를 실제로 기다리지 않도록 시계를 가짜로 돌린다.
    Given('20대 여성 소비자 C1이 로그인해 있고', () => {
      vi.useFakeTimers();
      signIn({
        role: 'consumer',
        accessToken: makeAccessToken({ role: 'consumer', sub: CONSUMER_ID }),
        profileComplete: true,
        consumer: { id: CONSUMER_ID, nickname: '소비자', ageGroup: '20s', gender: 'female' },
      });
    });

    And('진열 중인 상품 A의 제시 가격은 {any}원이다', (_, price: string) => {
      productPrice = parseWon(price);
    });
  });

  function productA() {
    return {
      id: PRODUCT_A_ID,
      productType: 'existing',
      categoryId: 3,
      name: '상품 A',
      price: productPrice,
      unitLabel: '1개',
      imageUrl: '',
      description: '테스트 상품',
    };
  }

  /** 이벤트 수집 API는 eventReply로 응답하고, 상품 A 상세 조회만 돌려주는 가짜 서버. */
  function serveEvents() {
    let eventIndex = 0;
    server = mockApi((call: MockApiCall): MockApiReply => {
      if (call.url === '/events') {
        const index = eventIndex;
        eventIndex += 1;
        return typeof eventReply === 'function' ? eventReply(call, index) : eventReply;
      }
      if (call.url === `/products/${PRODUCT_A_ID}`) return { status: 200, data: productA() };
      return { status: 404, data: errorBody('NOT_FOUND', '없음') };
    });
  }

  /** 상세 조회를 캐시에 미리 채워 불러오는 중 단계 없이 바로 그린다(가짜 시계에서는 findBy 대기가 멈춘다). */
  function viewProductA() {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(productDetailQueryKey(PRODUCT_A_ID), productA());
    queryClient.setQueryData(CATEGORIES_QUERY_KEY, SHOP_CATEGORY_MOCKS);
    renderWithRouteSource(
      `/shop/products/${PRODUCT_A_ID}`,
      createStaticAuthSource(TEST_AUTH_STATES.consumerComplete),
      { queryClient },
    );
  }

  /** 묶음 대기와 다시 시도 대기를 모두 지나 보낸다. */
  async function runPastRetries() {
    await vi.advanceTimersByTimeAsync(
      BATCH_DELAY_MS + RETRY_DELAYS_MS.reduce((sum, delay) => sum + delay, 0) + 100,
    );
  }

  /** 시나리오 1·2가 함께 쓰는 When. */
  function defineViewDetailWhen({ When }: Pick<StepTest, 'When'>) {
    When('C1이 상품 A 상세 화면을 보면', async () => {
      viewProductA();
      await runPastRetries();
    });
  }

  function productViewAttempts(): number {
    return (server?.calls ?? []).filter(
      (call) =>
        call.url === '/events' &&
        (call.body as { events: BehaviorEvent[] }).events.some(
          (event) => event.eventType === 'product_view' && event.productId === PRODUCT_A_ID,
        ),
    ).length;
  }

  ScenarioOutline(
    '이벤트 전송이 실패하면 최대 3번 다시 보낸다',
    ({ Given, When, Then, And }, variables) => {
      Given('이벤트 수집 API가 <실패>로 계속 실패하고', () => {
        eventReply = lookup(FAILURES, variables['실패']);
        serveEvents();
      });

      defineViewDetailWhen({ When });

      // 시도 횟수는 시나리오 문장의 숫자로 확인한다. 재시도 대기는 runPastRetries가 상수대로 모두 지나간다.
      Then(
        '상세 조회 이벤트 전송은 처음 {int}번과 재시도 {int}번, 모두 {int}번 시도된다',
        (_, firstAttempts: number, retries: number, totalAttempts: number) => {
          expect(firstAttempts + retries).toBe(totalAttempts);
          expect(productViewAttempts()).toBe(totalAttempts);
        },
      );

      And('상품 A 상세 화면은 그대로 보인다', () => {
        expect(screen.getByRole('heading', { level: 1, name: '상품 A' })).toBeInTheDocument();
      });
    },
  );

  Scenario('재시도까지 실패한 이벤트는 임시 큐에 남는다', ({ Given, When, Then }) => {
    Given('이벤트 수집 API가 연결 실패로 계속 실패하고', () => {
      eventReply = lookup(FAILURES, '연결 실패');
      serveEvents();
    });

    defineViewDetailWhen({ When });

    Then('상세 조회 이벤트가 임시 큐에 남는다', () => {
      expect(queuedEvents()).toMatchObject([
        { eventType: 'product_view', productId: PRODUCT_A_ID, presentedPrice: productPrice },
      ]);
    });
  });

  ScenarioOutline(
    '임시 큐에 남은 이벤트는 다시 보낼 수 있을 때 같은 이벤트 ID로 보낸다',
    ({ Given, When, Then, And }, variables) => {
      Given('상세 조회 이벤트 E1이 임시 큐에 남아 있고', () => {
        // 앱이 켜져 있는 상태에서(online 계기) 큐가 비어 있을 때 시작해야 시작 즉시 보내지 않는다.
        stops.push(startEventTracker());
        createEventQueueStore().append(CONSUMER_ID, [makeQueuedEvent(EVENT_IDS.E1, productPrice)]);
      });

      And('이벤트 수집 API가 다시 응답하고', () => {
        eventReply = ACCEPTED;
        serveEvents();
      });

      When('<계기>', async () => {
        const trigger = variables['계기'];
        if (trigger === '네트워크 연결이 돌아오면') {
          window.dispatchEvent(new Event('online'));
        } else if (trigger === 'C1이 서비스를 다시 열면') {
          // 페이지를 새로 열면 앱 시작 때 연결한 것이 다시 만들어진다.
          for (const stop of stops.splice(0)) stop();
          stops.push(startEventTracker());
        } else {
          throw new Error(`연결 코드에 없는 계기: ${trigger}`);
        }
        await vi.advanceTimersByTimeAsync(100);
      });

      Then('이벤트 E1을 같은 이벤트 ID로 다시 보낸다', () => {
        expect(sentEvents(server?.calls ?? [])).toEqual([
          expect.objectContaining({
            id: EVENT_IDS.E1,
            eventType: 'product_view',
            productId: PRODUCT_A_ID,
            presentedPrice: productPrice,
          }),
        ]);
      });

      And('서버가 받은 뒤 임시 큐에서 E1이 지워진다', () => {
        expect(queuedEvents().map((event) => event.id)).not.toContain(EVENT_IDS.E1);
        expect(queuedEvents()).toEqual([]);
      });
    },
  );

  Scenario(
    '묶음 중 일부가 거부되면 거부된 이벤트만 버리고 나머지는 다시 보낸다',
    ({ Given, And, When, Then }) => {
      Given('임시 큐에 상세 조회 이벤트 E1·E2·E3이 있고', () => {
        createEventQueueStore().append(
          CONSUMER_ID,
          ['E1', 'E2', 'E3'].map((name) => makeQueuedEvent(lookup(EVENT_IDS, name), productPrice)),
        );
      });

      And('이벤트 수집 API가 E2만 틀렸다고 거부하고', () => {
        // 첫 요청은 E2만 거부하고, 다시 보낸 요청은 받는다.
        eventReply = (_call, index) =>
          index === 0
            ? {
                status: 400,
                data: errorBody('INVALID_EVENT', '틀린 이벤트', { eventIds: [EVENT_IDS.E2] }),
              }
            : ACCEPTED;
        serveEvents();
      });

      When('임시 큐의 이벤트를 보내면', async () => {
        // 앱 시작(로그인 상태)이 임시 큐를 보낸다.
        stops.push(startEventTracker());
        await vi.advanceTimersByTimeAsync(100);
      });

      Then('E1과 E3을 다시 보낸다', () => {
        const batches = (server?.calls ?? []).map((call) =>
          (call.body as { events: BehaviorEvent[] }).events.map((event) => event.id),
        );
        expect(batches).toEqual([
          [EVENT_IDS.E1, EVENT_IDS.E2, EVENT_IDS.E3],
          [EVENT_IDS.E1, EVENT_IDS.E3],
        ]);
      });

      And('임시 큐에서 E2가 지워진다', () => {
        expect(queuedEvents().map((event) => event.id)).not.toContain(EVENT_IDS.E2);
        expect(queuedEvents()).toEqual([]);
      });
    },
  );
});
