import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect } from 'vitest';
import { clearSession, sessionAuthSource, signIn } from '../auth/session';
import { DELIVERY_STAGE_AFTER_MS } from '../pages/my/deliveryStatus';
import { PRICE_RATING_CONFIRM_HOLD_MS } from '../pages/my/OrderPriceRatings';
import { errorBody, mockApi, type MockApiReply } from '../test/mockApi';
import { renderWithRouteSource } from '../test/renderWithRoute';

const feature = await loadFeature('./price-rating.feature');

const CONSUMER = { id: 'u-1', nickname: '장보는곰', ageGroup: '20대', gender: '여' };
const ORDER_ID = '6a1f0c2d-3b4e-4f5a-8b6c-7d8e9f0a1b02';
const PRODUCT_IDS = {
  A: '0b7c6f4e-1d2a-4c3b-9e8f-7a6b5c4d3e01',
  B: '0b7c6f4e-1d2a-4c3b-9e8f-7a6b5c4d3e02',
} as const;
const OLD_ORDER_TIME = '2026-10-28T05:22:00.000Z';
const RATING_LABELS = ['비싸다', '적절하다', '싸다'];

type ProductKey = keyof typeof PRODUCT_IDS;

interface ItemSpec {
  key: ProductKey;
  type: 'existing' | 'upcoming';
  rating: string | null;
}

/** 서버가 돌려줄 주문 한 건. 상품 이름은 "상품 A"·"상품 B"다. */
function orderPayload(items: ItemSpec[], createdAt: string) {
  return {
    id: ORDER_ID,
    orderNo: '20261028-000002',
    purchasePath: 'cart',
    totalAmount: 3000 * items.length,
    payLabel: '새벽카드',
    items: items.map((item) => ({
      productId: PRODUCT_IDS[item.key],
      productName: `상품 ${item.key}`,
      presentedPrice: 3000,
      quantity: 1,
      imageUrl: null,
      productStatus: 'listed',
      productType: item.type,
      priceRating: item.rating,
    })),
    createdAt,
  };
}

let server: ReturnType<typeof mockApi> | undefined;
let order = orderPayload([], OLD_ORDER_TIME);
let ratingReply: (() => MockApiReply) | undefined;

/** 주문 목록 GET은 지금 order를 돌려주고, 가격 평가 POST는 ratingReply(없으면 201)로 답한다. 저장되면 order에 반영한다. */
function serve() {
  server?.restore();
  server = mockApi((call) => {
    if (call.method === 'POST' && call.url.endsWith('/price-ratings')) {
      const body = call.body as { productId: string; rating: string };
      if (ratingReply) return ratingReply();
      order = {
        ...order,
        items: order.items.map((item) =>
          item.productId === body.productId ? { ...item, priceRating: body.rating } : item,
        ),
      };
      return {
        status: 201,
        data: {
          virtualOrderId: ORDER_ID,
          productId: body.productId,
          rating: body.rating,
          createdAt: '2026-11-12T01:00:00.000Z',
        },
      };
    }
    if (call.url.startsWith('/virtual-orders')) {
      return { status: 200, data: { items: [order], nextCursor: null } };
    }
    return { status: 202, data: { saved: [], duplicates: [] } };
  });
}

function setOrder(items: ItemSpec[], createdAt = OLD_ORDER_TIME) {
  order = orderPayload(items, createdAt);
}

async function openOrderHistory() {
  serve();
  clearSession();
  signIn({ role: 'consumer', accessToken: 'access-u', profileComplete: true, consumer: CONSUMER });
  renderWithRouteSource('/my', sessionAuthSource);
  return screen.findByRole('article');
}

function ratingRequests() {
  return server?.calls.filter((call) => call.url.endsWith('/price-ratings')) ?? [];
}

function orderListRequests() {
  return (
    server?.calls.filter(
      (call) => call.method === 'GET' && call.url.startsWith('/virtual-orders'),
    ) ?? []
  );
}

function ratingSection(card: HTMLElement) {
  return within(card).queryByRole('group', { name: /이 가격, 어떠세요/ });
}

function ratingRow(card: HTMLElement, name: string) {
  return within(card).getByRole('group', { name });
}

const STILL_ASKING: ItemSpec = { key: 'A', type: 'upcoming', rating: null };

/** earlier가 later보다 문서 순서로 앞인지. */
function isBefore(earlier: Element, later: Element) {
  return Boolean(earlier.compareDocumentPosition(later) & Node.DOCUMENT_POSITION_FOLLOWING);
}

/** 답 하나를 키보드(포커스 + Enter)로 고른다. */
async function chooseWithKeyboard(card: HTMLElement, name: string, label: string) {
  within(ratingRow(card, name)).getByRole('button', { name: label }).focus();
  await userEvent.keyboard('{Enter}');
}

describeFeature(feature, ({ AfterEachScenario, Scenario, ScenarioOutline }) => {
  AfterEachScenario(() => {
    cleanup();
    server?.restore();
    server = undefined;
    ratingReply = undefined;
    clearSession();
  });

  Scenario(
    '아직 답하지 않은 테스트 상품은 배송 완료 카드 맨 아래에서 상품당 한 줄로 묻는다',
    ({ Given, When, Then, And }) => {
      let card: HTMLElement;

      Given(
        '소비자 C1이 아직 가격 평가하지 않은 테스트 상품 A와 기존 상품 B를 산 도착한 가상 주문 O1이 있고',
        () => {
          setOrder([STILL_ASKING, { key: 'B', type: 'existing', rating: null }]);
        },
      );
      When('C1이 주문 내역 화면을 보면', async () => {
        card = await openOrderHistory();
      });
      Then('O1 카드의 결제 금액 줄 아래에 테스트 상품 A의 가격 평가 한 줄이 보이고', () => {
        const total = within(card).getByText('결제 금액 (가상) · 실제 지출 0원');
        const section = ratingSection(card);
        expect(section).toBeInTheDocument();
        expect(isBefore(total, section as HTMLElement)).toBe(true);
        expect(ratingRow(section as HTMLElement, '상품 A')).toBeVisible();
      });
      And('그 줄에는 상품 이름과 답 3개가 있고', () => {
        const row = ratingRow(ratingSection(card) as HTMLElement, '상품 A');
        expect(within(row).getByText('상품 A')).toBeInTheDocument();
        expect(
          within(row)
            .getAllByRole('button')
            .map((button) => button.textContent),
        ).toEqual(RATING_LABELS);
      });
      And('기존 상품 B의 가격 평가 줄은 없다', () => {
        expect(
          within(ratingSection(card) as HTMLElement).queryByRole('group', { name: '상품 B' }),
        ).not.toBeInTheDocument();
      });
    },
  );

  ScenarioOutline(
    '물을 상품이 없는 배송 완료 카드에는 가격 평가를 붙이지 않는다',
    ({ Given, When, Then }, variables) => {
      let card: HTMLElement;

      Given('소비자 C1이 <상황> 도착한 가상 주문 O1이 있고', () => {
        setOrder(
          variables['상황'].startsWith('이미')
            ? [{ key: 'A', type: 'upcoming', rating: 'fair' }]
            : [{ key: 'B', type: 'existing', rating: null }],
        );
      });
      When('C1이 주문 내역 화면을 보면', async () => {
        card = await openOrderHistory();
      });
      Then('O1 카드에 가격 평가가 붙지 않는다', () => {
        expect(ratingSection(card)).not.toBeInTheDocument();
        RATING_LABELS.forEach((label) =>
          expect(within(card).queryByRole('button', { name: label })).not.toBeInTheDocument(),
        );
      });
    },
  );

  Scenario('배송 중인 주문 카드에는 가격 평가를 붙이지 않는다', ({ Given, When, Then }) => {
    let card: HTMLElement;

    Given(
      '소비자 C1이 아직 가격 평가하지 않은 테스트 상품 A를 산 배송 중 단계인 가상 주문 O1이 있고',
      () => {
        setOrder(
          [STILL_ASKING],
          new Date(Date.now() - DELIVERY_STAGE_AFTER_MS.shipping - 500).toISOString(),
        );
      },
    );
    When('C1이 주문 내역 화면을 보면', async () => {
      card = await openOrderHistory();
    });
    Then('O1 카드에 가격 평가가 붙지 않는다', () => {
      expect(ratingSection(card)).not.toBeInTheDocument();
      expect(within(card).queryByRole('button', { name: '적절하다' })).not.toBeInTheDocument();
    });
  });

  Scenario(
    '답을 키보드로 고르면 한 번 제출하고 확인을 보인 뒤 그 줄이 사라진다',
    ({ Given, When, Then, And }) => {
      let card: HTMLElement;

      Given(
        '소비자 C1이 아직 가격 평가하지 않은 테스트 상품 A를 산 도착한 가상 주문 O1이 있고',
        () => {
          setOrder([STILL_ASKING]);
        },
      );
      And('C1이 주문 내역 화면을 보고 있고', async () => {
        card = await openOrderHistory();
      });
      When('C1이 상품 A의 가격 평가에서 "적절하다"를 키보드로 고르면', async () => {
        await chooseWithKeyboard(card, '상품 A', '적절하다');
      });
      Then('가격 평가 제출 요청이 상품 A와 답 fair로 한 번 보내지고', async () => {
        await waitFor(() => expect(ratingRequests()).toHaveLength(1));
        expect(ratingRequests()[0]).toMatchObject({
          method: 'POST',
          url: `/virtual-orders/${ORDER_ID}/price-ratings`,
          body: { productId: PRODUCT_IDS.A, rating: 'fair' },
        });
      });
      And('상품 A 줄에 응답했다는 확인이 보이고', async () => {
        const row = ratingRow(card, '상품 A');
        expect(await within(row).findByText('응답했어요')).toBeInTheDocument();
        expect(within(row).getByRole('button', { name: '적절하다' })).toHaveAttribute(
          'aria-pressed',
          'true',
        );
      });
      And('잠시 뒤 O1 카드에서 가격 평가가 사라진다', async () => {
        await waitFor(() => expect(ratingSection(card)).not.toBeInTheDocument(), {
          timeout: PRICE_RATING_CONFIRM_HOLD_MS + 1500,
        });
        // 주문 목록을 다시 불러와 서버 priceRating이 채워져도 다시 묻지 않는다.
        await waitFor(() => expect(orderListRequests().length).toBeGreaterThan(1));
        expect(ratingSection(card)).not.toBeInTheDocument();
      });
    },
  );

  Scenario('제출이 실패하면 줄을 그대로 두고 다시 고를 수 있다', ({ Given, When, Then, And }) => {
    let card: HTMLElement;

    Given(
      '소비자 C1이 아직 가격 평가하지 않은 테스트 상품 A를 산 도착한 가상 주문 O1이 있고',
      () => {
        setOrder([STILL_ASKING]);
      },
    );
    And('가격 평가 제출이 서버 오류로 실패하고', () => {
      ratingReply = () => ({
        status: 500,
        data: errorBody('INTERNAL_ERROR', '서버 내부 오류'),
      });
    });
    And('C1이 주문 내역 화면을 보고 있고', async () => {
      card = await openOrderHistory();
    });
    When('C1이 상품 A의 가격 평가에서 "싸다"를 키보드로 고르면', async () => {
      await chooseWithKeyboard(card, '상품 A', '싸다');
    });
    Then('상품 A 줄이 그대로 남고', async () => {
      await waitFor(() => expect(ratingRequests()).toHaveLength(1));
      await screen.findByRole('alert');
      expect(ratingRow(card, '상품 A')).toBeInTheDocument();
    });
    And('저장하지 못했다는 안내가 보이고', () => {
      expect(screen.getByRole('alert')).toHaveTextContent('저장하지 못했어요');
    });
    And('C1이 상품 A의 답을 다시 고를 수 있다', async () => {
      ratingReply = undefined;
      const row = ratingRow(card, '상품 A');
      expect(within(row).getByRole('button', { name: '적절하다' })).not.toHaveAttribute(
        'aria-disabled',
        'true',
      );
      expect(within(row).getByRole('button', { name: '싸다' })).toHaveAttribute(
        'aria-pressed',
        'false',
      );
      await chooseWithKeyboard(card, '상품 A', '적절하다');
      await waitFor(() => expect(ratingRequests()).toHaveLength(2));
      expect(await within(row).findByText('응답했어요')).toBeInTheDocument();
    });
  });
});
