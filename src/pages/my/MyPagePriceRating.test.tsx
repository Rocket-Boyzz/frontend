import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { CATEGORIES_QUERY_KEY } from '../../api/categories';
import { PRICE_RATING_ALREADY_SUBMITTED_CODE } from '../../api/virtualOrders';
import { clearSession, sessionAuthSource, signIn } from '../../auth/session';
import { errorBody, mockApi, type MockApiReply } from '../../test/mockApi';
import { createTestQueryClient, renderWithRouteSource } from '../../test/renderWithRoute';
import { SHOP_CATEGORY_MOCKS } from '../shop/categoryMocks';
import { PRICE_RATING_CONFIRM_HOLD_MS } from './OrderPriceRatings';

/*
 * 마이페이지 화면(/my)에서 API까지 거치는 가격 평가 흐름(ROC-315, 요구사항 FR-028, 공통 ADR-071 결정 10·ADR-073).
 * 원래 src/features/price-rating.feature의 시나리오였으나 bdd-test 규칙(.feature는 QA가 넣은 복사본만 두고 이 레포에서 새로 만들지 않는다)에 따라
 * 일반 통합 테스트로 옮겼다. 카드 하단 위치·가로 나열·대상 품목·제출 중·실패 후 재시도·포커스는 OrderPriceRatings.test.tsx가 확인한다.
 * TC 시나리오 없음: ROC-315 — 배송 완료 주문 카드 하단에서 테스트 상품의 가격 평가를 키보드로 한 번 제출하면 확인을 보인 뒤 사라지고, 다시 들어와도 묻지 않는다.
 */

const CONSUMER = { id: 'u-1', nickname: '장보는곰', ageGroup: '20대', gender: '여' };
const ORDER_ID = '6a1f0c2d-3b4e-4f5a-8b6c-7d8e9f0a1b02';
const PRODUCT_IDS = {
  A: '0b7c6f4e-1d2a-4c3b-9e8f-7a6b5c4d3e01',
  C: '0b7c6f4e-1d2a-4c3b-9e8f-7a6b5c4d3e03',
} as const;
const OLD_ORDER_TIME = '2026-10-28T05:22:00.000Z';
const WAIT_MS = PRICE_RATING_CONFIRM_HOLD_MS + 1500;

type ProductKey = keyof typeof PRODUCT_IDS;

/** 서버가 돌려줄 주문 한 건. 상품 이름은 "상품 A"처럼 키 글자로 붙인다. 모두 아직 답하지 않은 테스트 상품이다. */
function orderOf(...keys: ProductKey[]) {
  return {
    id: ORDER_ID,
    orderNo: '20261028-000002',
    purchasePath: 'cart',
    totalAmount: 3000 * keys.length,
    payLabel: '새벽카드',
    items: keys.map((key) => ({
      productId: PRODUCT_IDS[key],
      productName: `상품 ${key}`,
      presentedPrice: 3000,
      quantity: 1,
      imageUrl: null,
      productStatus: 'listed',
      productType: 'upcoming',
      priceRating: null as string | null,
    })),
    createdAt: OLD_ORDER_TIME,
  };
}

let server: ReturnType<typeof mockApi> | undefined;
let order = orderOf('A');
let ratingReply: (() => MockApiReply) | undefined;
/** true면 첫 조회 뒤의 주문 목록 받기가 실패한다(저장 뒤 캐시만 남은 상황). */
let isListDown = false;
let isListServed = false;

afterEach(() => {
  cleanup();
  server?.restore();
  server = undefined;
  ratingReply = undefined;
  isListDown = false;
  isListServed = false;
  clearSession();
});

/** 주문 목록 GET은 지금 order를 돌려주고, 가격 평가 POST는 ratingReply(없으면 201)로 답한다. 201이면 order에 반영한다. */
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
    // 지킨 돈 합계(ROC-339)는 이 테스트의 관심사가 아니라 항상 성공으로 답한다(목록 장애가 합계 오류 안내로 섞이지 않게).
    if (call.url === '/virtual-orders/summary') {
      return { status: 200, data: { totalAmount: 0, orderCount: 0 } };
    }
    if (call.url.startsWith('/virtual-orders')) {
      if (isListServed && isListDown) {
        return { status: 500, data: errorBody('INTERNAL_ERROR', '서버 내부 오류') };
      }
      isListServed = true;
      return { status: 200, data: { items: [order], nextCursor: null } };
    }
    return { status: 202, data: { saved: [], duplicates: [] } };
  });
}

function openOrderHistory(queryClient = createTestQueryClient()) {
  serve();
  clearSession();
  signIn({ role: 'consumer', accessToken: 'access-u', profileComplete: true, consumer: CONSUMER });
  queryClient.setQueryData(CATEGORIES_QUERY_KEY, SHOP_CATEGORY_MOCKS);
  const view = renderWithRouteSource('/my', sessionAuthSource, { queryClient });
  return { ...view, queryClient, card: screen.findByRole('article') };
}

function ratingRequests() {
  return server?.calls.filter((call) => call.url.endsWith('/price-ratings')) ?? [];
}

function orderListRequests() {
  return (
    server?.calls.filter(
      (call) =>
        call.method === 'GET' &&
        call.url.startsWith('/virtual-orders') &&
        call.url !== '/virtual-orders/summary',
    ) ?? []
  );
}

function ratingArea(card: HTMLElement) {
  return within(card).queryByRole('group', { name: /이 가격, 어떠세요/ });
}

function ratingRow(card: HTMLElement, name: string) {
  return within(card).getByRole('group', { name });
}

/** 답 하나를 키보드(포커스 + Enter)로 고른다. 칩 이름은 "답, 상품 이름"이다. */
async function chooseWithKeyboard(card: HTMLElement, name: string, label: string) {
  within(ratingRow(card, name))
    .getByRole('button', { name: `${label}, ${name}` })
    .focus();
  await userEvent.keyboard('{Enter}');
}

describe('마이페이지 가격 평가 제출 흐름(ROC-315)', () => {
  it('답을 키보드로 고르면 한 번 제출하고 확인을 보인 뒤 사라지며, 목록을 다시 받아도 묻지 않는다', async () => {
    order = orderOf('A');
    const card = await openOrderHistory().card;

    await chooseWithKeyboard(card, '상품 A', '적당해요');

    await waitFor(() => expect(ratingRequests()).toHaveLength(1));
    expect(ratingRequests()[0]).toMatchObject({
      method: 'POST',
      url: `/virtual-orders/${ORDER_ID}/price-ratings`,
      body: { productId: PRODUCT_IDS.A, rating: 'fair' },
    });
    expect(await within(ratingRow(card, '상품 A')).findByText('응답했어요')).toBeInTheDocument();
    await waitFor(() => expect(ratingArea(card)).not.toBeInTheDocument(), { timeout: WAIT_MS });
    // 주문 목록을 다시 불러와 서버 priceRating이 채워져도 다시 묻지 않는다.
    await waitFor(() => expect(orderListRequests().length).toBeGreaterThan(1));
    expect(ratingArea(card)).not.toBeInTheDocument();
  });

  it('제출한 묶음이 사라지면 남은 묶음이 영역의 첫 묶음이 된다', async () => {
    order = orderOf('A', 'C');
    const card = await openOrderHistory().card;

    await chooseWithKeyboard(card, '상품 A', '싸요');

    await waitFor(
      () => expect(within(card).queryByRole('group', { name: '상품 A' })).not.toBeInTheDocument(),
      { timeout: WAIT_MS },
    );
    const area = ratingArea(card) as HTMLElement;
    expect(within(area).getAllByRole('group')).toHaveLength(1);
    expect(within(area).getAllByRole('group')[0]).toHaveAccessibleName('상품 C');
  });

  it('저장하지 못하면 묶음이 남고 안내가 보이며 다시 골라 제출할 수 있다', async () => {
    order = orderOf('A');
    ratingReply = () => ({ status: 500, data: errorBody('INTERNAL_ERROR', '서버 내부 오류') });
    const card = await openOrderHistory().card;

    await chooseWithKeyboard(card, '상품 A', '싸요');

    await waitFor(() => expect(ratingRequests()).toHaveLength(1));
    expect(await screen.findByRole('alert')).toHaveTextContent('저장하지 못했어요');
    expect(ratingRow(card, '상품 A')).toBeInTheDocument();
    ratingReply = undefined;
    await chooseWithKeyboard(card, '상품 A', '적당해요');
    await waitFor(() => expect(ratingRequests()).toHaveLength(2));
    expect(await within(ratingRow(card, '상품 A')).findByText('응답했어요')).toBeInTheDocument();
  });
});

describe('저장한 품목은 목록을 다시 받지 못해도 다시 묻지 않는다(ROC-315)', () => {
  /** 저장 → 확인 → 사라진 뒤 마이페이지를 닫았다가(언마운트) 같은 캐시로 다시 연다. */
  async function submitThenReopen(label: string) {
    order = orderOf('A');
    isListDown = true;
    const first = openOrderHistory();
    const card = await first.card;
    await chooseWithKeyboard(card, '상품 A', label);
    await waitFor(() => expect(ratingRequests()).toHaveLength(1));
    await waitFor(() => expect(ratingArea(card)).not.toBeInTheDocument(), { timeout: WAIT_MS });
    // 저장 뒤 목록 다시 받기가 실패했다.
    await waitFor(() => expect(orderListRequests().length).toBeGreaterThan(1));
    first.unmount();

    // 다시 열면 mockApi가 새로 만들어져 요청 기록도 새로 시작한다.
    const reopened = await openOrderHistory(first.queryClient).card;
    // 다시 열 때 목록을 또 받으려다 실패해도(캐시의 옛 priceRating이 null이어도) 묻지 않는다.
    await waitFor(() => expect(orderListRequests().length).toBeGreaterThan(0));
    return reopened;
  }

  it('저장 뒤 목록 다시 받기가 실패한 채 마이페이지를 나갔다 돌아와도 그 품목을 묻지 않는다', async () => {
    const reopened = await submitThenReopen('적당해요');

    expect(ratingArea(reopened)).not.toBeInTheDocument();
    expect(within(reopened).queryByRole('button', { name: /적당해요/ })).not.toBeInTheDocument();
  });

  it('이미 저장돼 409로 성공 처리한 품목도 다시 묻지 않는다', async () => {
    ratingReply = () => ({
      status: 409,
      data: errorBody(PRICE_RATING_ALREADY_SUBMITTED_CODE, '이미 제출했습니다.', {
        rating: 'cheap',
      }),
    });

    const reopened = await submitThenReopen('싸요');

    expect(ratingArea(reopened)).not.toBeInTheDocument();
  });

  it('저장하지 못한 품목은 캐시를 바꾸지 않아 다시 열면 다시 묻는다', async () => {
    order = orderOf('A');
    ratingReply = () => ({ status: 500, data: errorBody('INTERNAL_ERROR', '서버 내부 오류') });
    const first = openOrderHistory();
    const card = await first.card;
    await chooseWithKeyboard(card, '상품 A', '싸요');
    await screen.findByRole('alert');
    first.unmount();

    const reopened = await openOrderHistory(first.queryClient).card;

    expect(ratingRow(reopened, '상품 A')).toBeInTheDocument();
  });
});
