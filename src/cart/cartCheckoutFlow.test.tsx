import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { CATEGORIES_QUERY_KEY } from '../api/categories';
import { IDEMPOTENCY_KEY_HEADER } from '../api/idempotency';
import { VIRTUAL_ORDERS_QUERY_KEY } from '../api/virtualOrders';
import { AuthProvider } from '../auth/AuthProvider';
import { clearSession, signIn } from '../auth/session';
import { createStaticAuthSource } from '../auth/staticAuthSource';
import { ORDER_RESULT_UNKNOWN_MESSAGE } from '../components/checkout/checkoutMessages';
import { resetEventTrackerForTest } from '../events/trackEvent';
import { SHOP_CATEGORY_MOCKS } from '../pages/shop/categoryMocks';
import { makeAccessToken } from '../test/accessTokens';
import { errorBody, mockApi, type MockApiCall, type MockApiReply } from '../test/mockApi';
import { createTestQueryClient, TEST_AUTH_STATES } from '../test/renderWithRoute';
import { resetCartStoreForTest } from './cartStore';

/*
 * 장바구니 → 가상 결제(ROC-40). 장바구니 모달의 '가상 결제하기'가 결제 모달·주문 요청·완료 화면으로 이어지는 흐름을
 * 앱 전체(소비자 레이아웃의 CartProvider)로 확인한다. 서버는 mockApi로 흉내 낸다.
 */

const CART_KEY = 'rocket.cart.v1:consumer-1';
const ID_COLA = '11111111-1111-4111-8111-111111111111';
const ID_GIMBAP = '22222222-2222-4222-8222-222222222222';
const ID_RAMEN = '33333333-3333-4333-8333-333333333333';

interface Row {
  productId: string;
  productName: string;
  price: number;
  quantity: number;
  imageUrl: string;
}

const COLA: Row = {
  productId: ID_COLA,
  productName: '제로 콜라',
  price: 1800,
  quantity: 2,
  imageUrl: '',
};
const GIMBAP: Row = {
  productId: ID_GIMBAP,
  productName: '참치김밥',
  price: 3200,
  quantity: 1,
  imageUrl: '',
};
const RAMEN: Row = {
  productId: ID_RAMEN,
  productName: '불맛 라면',
  price: 4500,
  quantity: 3,
  imageUrl: '',
};

const SHELF_PRICES: Record<string, { name: string; price: number }> = {
  [ID_COLA]: { name: '제로 콜라', price: 1800 },
  [ID_GIMBAP]: { name: '참치김밥', price: 3200 },
  [ID_RAMEN]: { name: '불맛 라면', price: 4500 },
};

let server: ReturnType<typeof mockApi> | undefined;
let queryClient: QueryClient | undefined;

afterEach(() => {
  cleanup();
  server?.restore();
  server = undefined;
  queryClient = undefined;
  vi.restoreAllMocks();
  clearSession();
  resetEventTrackerForTest();
  resetCartStoreForTest();
  window.localStorage.clear();
});

interface OrderBody {
  purchasePath: string;
  items: { productId: string; quantity: number }[];
  payLabel: string;
}

/** 서버가 요청 본문으로 만들어 돌려주는 201. 가격은 진열 가격(장바구니 가격과 달라도 오류 없음)이다. */
function createdFor(call: MockApiCall, orderNo = '20261109-000001'): MockApiReply {
  const body = call.body as OrderBody;
  const items = body.items.map(({ productId, quantity }) => ({
    productId,
    productName: SHELF_PRICES[productId].name,
    presentedPrice: SHELF_PRICES[productId].price,
    quantity,
    imageUrl: null,
    productStatus: 'listed',
    productType: 'existing',
    priceRating: null,
  }));
  return {
    status: 201,
    data: {
      id: '6a1f0c2d-3b4e-4f5a-8b6c-7d8e9f0a1b2c',
      orderNo,
      purchasePath: body.purchasePath,
      totalAmount: items.reduce((sum, item) => sum + item.presentedPrice * item.quantity, 0),
      payLabel: body.payLabel,
      items,
      createdAt: '2026-11-09T01:02:03.456Z',
    },
  };
}

type OrderReply = MockApiReply | ((call: MockApiCall) => MockApiReply);

/** POST /virtual-orders 호출마다 replies를 차례로 쓴다. 다 쓰면 201을 만든다. */
function serve(replies: OrderReply[] = []) {
  const queue = [...replies];
  server = mockApi((call) => {
    if (call.url === '/events') return { status: 202, data: { saved: [], duplicates: [] } };
    if (call.url === '/virtual-orders' && call.method === 'POST') {
      const next = queue.shift();
      if (next === undefined) return createdFor(call);
      return typeof next === 'function' ? next(call) : next;
    }
    if (call.url.startsWith('/virtual-orders')) {
      return { status: 200, data: { items: [], nextCursor: null } };
    }
    return { status: 404, data: errorBody('NOT_FOUND', '없음') };
  });
  return server;
}

function orderCalls() {
  return (server?.calls ?? []).filter(
    (call) => call.url === '/virtual-orders' && call.method === 'POST',
  );
}

function keyOf(call: MockApiCall): string | undefined {
  const value = call.headers.get(IDEMPOTENCY_KEY_HEADER);
  return typeof value === 'string' ? value : undefined;
}

function signInAs(consumerId: string) {
  signIn({
    role: 'consumer',
    accessToken: makeAccessToken({ role: 'consumer', sub: consumerId }),
    profileComplete: true,
    consumer: { id: consumerId, nickname: '소비자', ageGroup: '20s', gender: 'female' },
  });
}

function NavigateButton({ to }: { to: string }) {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => void navigate(to)}>
      {`이동 ${to}`}
    </button>
  );
}

/** 소비자 레이아웃의 홈을 그린다. 장바구니는 localStorage에 미리 넣은 행이다. */
function renderWithCart(rows: Row[]) {
  signInAs('consumer-1');
  window.localStorage.setItem(CART_KEY, JSON.stringify(rows));
  queryClient = createTestQueryClient();
  queryClient.setQueryData(CATEGORIES_QUERY_KEY, SHOP_CATEGORY_MOCKS);
  const source = createStaticAuthSource(TEST_AUTH_STATES.consumerComplete);
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider source={source}>
        <MemoryRouter initialEntries={['/my']}>
          <App />
          <NavigateButton to="/shop" />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

function storedCart(): Row[] {
  return JSON.parse(window.localStorage.getItem(CART_KEY) ?? '[]') as Row[];
}

function openCart() {
  fireEvent.click(screen.getAllByRole('button', { name: /^장바구니/ })[0]);
  return screen.getByRole('dialog', { name: '장바구니' });
}

function checkoutDialog() {
  return screen.getByRole('dialog', { name: '가상 주문·결제' });
}

/** 결제 처리 중에는 이름이 다른 처리 중 상자가 떠 있어, 결제 화면으로 돌아온 뒤의 모달을 기다려 찾는다. */
async function findCheckoutDialog() {
  return screen.findByRole('dialog', { name: '가상 주문·결제' });
}

async function findCheckoutAlert() {
  return within(await findCheckoutDialog()).findByRole('alert');
}

function openCheckout() {
  const cart = openCart();
  fireEvent.click(within(cart).getByRole('button', { name: /가상 결제하기$/ }));
  return checkoutDialog();
}

/** 동의하고 '가상 결제하기'를 누른다. 처리 중에는 결제 버튼이 없으므로 한 번에 한 번만 부른다. */
function agreeAndPay(dialog: HTMLElement = checkoutDialog()) {
  const agreement = within(dialog).getByRole('checkbox', { name: /가상 결제임을 확인했습니다/ });
  if (!(agreement as HTMLInputElement).checked) fireEvent.click(agreement);
  fireEvent.click(within(dialog).getByRole('button', { name: /가상 결제하기$/ }));
}

describe('장바구니 가상 결제(ROC-40)', () => {
  it('ROC-40: 장바구니 상품 전체가 결제 모달에 담기고, 결제하면 purchasePath cart로 주문하고 완료 화면을 보인다', async () => {
    serve();
    renderWithCart([COLA, GIMBAP]);

    const dialog = openCheckout();
    expect(within(dialog).getByText('주문 상품 2종 · 3개')).toBeInTheDocument();
    expect(within(dialog).getByText(/제로 콜라/)).toBeInTheDocument();
    expect(within(dialog).getByText(/참치김밥/)).toBeInTheDocument();
    agreeAndPay(dialog);

    const complete = await screen.findByRole('dialog', { name: '가상 주문이 완료됐어요' });
    expect(within(complete).getByText('20261109-000001')).toBeInTheDocument();
    expect(within(complete).getByText('새벽카드 (가상)')).toBeInTheDocument();
    expect(within(complete).getByText('6,800원')).toBeInTheDocument();
    expect(orderCalls()).toHaveLength(1);
    expect(orderCalls()[0].body).toEqual({
      purchasePath: 'cart',
      items: [
        { productId: ID_COLA, quantity: 2 },
        { productId: ID_GIMBAP, quantity: 1 },
      ],
      payLabel: '새벽카드',
    });
  });

  it('ROC-40: 주문 요청에 ASCII order-uuid 형식의 Idempotency-Key를 붙인다', async () => {
    serve();
    renderWithCart([COLA]);

    agreeAndPay(openCheckout());
    await screen.findByRole('dialog', { name: '가상 주문이 완료됐어요' });

    expect(keyOf(orderCalls()[0])).toMatch(
      /^order-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
  });

  it('ROC-40: 201을 받으면 주문한 상품만 장바구니에서 빼고(그 사이 다른 탭이 담은 상품은 남김) 주문 목록 조회를 무효화한다', async () => {
    serve([
      (call) => {
        // 요청이 나가 있는 동안 다른 탭이 새 상품을 담았다.
        window.localStorage.setItem(CART_KEY, JSON.stringify([COLA, GIMBAP, RAMEN]));
        return createdFor(call);
      },
    ]);
    renderWithCart([COLA, GIMBAP]);
    const invalidate = vi.spyOn(queryClient as QueryClient, 'invalidateQueries');

    agreeAndPay(openCheckout());
    await screen.findByRole('dialog', { name: '가상 주문이 완료됐어요' });

    expect(storedCart().map((row) => row.productId)).toEqual([ID_RAMEN]);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: VIRTUAL_ORDERS_QUERY_KEY });
  });

  it('ROC-40: 완료 화면을 닫으면 아무 모달도 남지 않고, 장바구니를 다시 열면 비어 있다', async () => {
    serve();
    renderWithCart([COLA]);

    agreeAndPay(openCheckout());
    const complete = await screen.findByRole('dialog', { name: '가상 주문이 완료됐어요' });
    fireEvent.click(within(complete).getByRole('button', { name: '쇼핑 계속하기' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(within(openCart()).getByText('장바구니가 비어 있습니다.')).toBeInTheDocument();
  });

  it('ROC-40: 완료 화면의 주문 내역 보기로 이동하면 완료 화면이 닫힌다(레이아웃에 남아 있지 않는다)', async () => {
    serve();
    renderWithCart([COLA]);

    agreeAndPay(openCheckout());
    const complete = await screen.findByRole('dialog', { name: '가상 주문이 완료됐어요' });
    fireEvent.click(within(complete).getByRole('link', { name: /주문 내역/ }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('ROC-40: 결제 모달을 닫으면 장바구니 모달로 돌아가고 장바구니는 그대로다', () => {
    serve();
    renderWithCart([COLA, GIMBAP]);

    fireEvent.click(within(openCheckout()).getByRole('button', { name: '닫기' }));

    expect(screen.queryByRole('dialog', { name: '가상 주문·결제' })).not.toBeInTheDocument();
    const cart = screen.getByRole('dialog', { name: '장바구니' });
    expect(within(cart).getByText('제로 콜라')).toBeInTheDocument();
    expect(storedCart()).toHaveLength(2);
    expect(orderCalls()).toHaveLength(0);
  });

  it('ROC-40: 동의하지 않으면 주문을 보내지 않는다', () => {
    serve();
    renderWithCart([COLA]);

    fireEvent.click(within(openCheckout()).getByRole('button', { name: /가상 결제하기$/ }));

    expect(orderCalls()).toHaveLength(0);
  });

  it('ROC-40: 처리 중에는 닫을 수 없고, 연속으로 눌러도 주문은 한 번만 보낸다', async () => {
    serve([
      (call) => ({ ...(createdFor(call) as { status: number; data: unknown }), delayMs: 30 }),
    ]);
    renderWithCart([COLA]);
    const dialog = openCheckout();
    const agreement = within(dialog).getByRole('checkbox', { name: /가상 결제임을 확인했습니다/ });
    fireEvent.click(agreement);
    const pay = within(dialog).getByRole('button', { name: /가상 결제하기$/ });

    fireEvent.click(pay);
    fireEvent.click(pay);

    const processing = screen.getByRole('dialog', { name: /가상 결제/ });
    expect(within(processing).queryByRole('button', { name: '닫기' })).not.toBeInTheDocument();
    fireEvent.keyDown(processing, { key: 'Escape' });
    await screen.findByRole('dialog', { name: '가상 주문이 완료됐어요' });
    expect(orderCalls()).toHaveLength(1);
  });

  it('ROC-40: 브라우저는 virtual_purchase 이벤트를 보내지 않는다(서버가 주문과 함께 기록한다)', async () => {
    serve();
    renderWithCart([COLA, GIMBAP]);

    agreeAndPay(openCheckout());
    await screen.findByRole('dialog', { name: '가상 주문이 완료됐어요' });
    await act(() => new Promise((resolve) => setTimeout(resolve, 30)));

    const events = (server?.calls ?? [])
      .filter((call) => call.url === '/events')
      .flatMap((call) => (call.body as { events: { eventType: string }[] }).events);
    expect(events.map((event) => event.eventType)).not.toContain('virtual_purchase');
  });
});

describe('판매가 끝난 상품 PRODUCT_NOT_LISTED (ROC-40)', () => {
  const NOT_LISTED = (productIds: unknown) => ({
    status: 400,
    data: errorBody('PRODUCT_NOT_LISTED', '진열 중이 아닌 상품이 있어요.', { productIds }),
  });

  it('ROC-40: 판매가 끝난 상품을 장바구니에서 자동으로 빼고, 기존 오류 안내 자리에 개수와 다시 결제 안내를 보인다', async () => {
    serve([NOT_LISTED([ID_GIMBAP])]);
    renderWithCart([COLA, GIMBAP, RAMEN]);

    const dialog = openCheckout();
    agreeAndPay(dialog);

    const alert = await findCheckoutAlert();
    expect(alert).toHaveTextContent(
      '판매가 끝난 상품 1개를 장바구니에서 뺐어요. 남은 상품으로 다시 결제해 주세요.',
    );
    expect(storedCart().map((row) => row.productId)).toEqual([ID_COLA, ID_RAMEN]);
    // 결제 창의 상품·금액도 남은 상품으로 바뀐다(1,800×2 + 4,500×3 = 17,100원).
    const after = checkoutDialog();
    expect(within(after).getByText('주문 상품 2종 · 5개')).toBeInTheDocument();
    expect(within(after).queryByText(/참치김밥/)).not.toBeInTheDocument();
    expect(
      within(after).getByRole('button', { name: '17,100원 가상 결제하기' }),
    ).toBeInTheDocument();
  });

  it('ROC-40: 남은 상품으로 다시 결제하면 새 Idempotency-Key와 남은 상품 본문으로 보내고 성공한다', async () => {
    serve([NOT_LISTED([ID_GIMBAP])]);
    renderWithCart([COLA, GIMBAP, RAMEN]);

    agreeAndPay(openCheckout());
    await findCheckoutAlert();
    agreeAndPay();

    await screen.findByRole('dialog', { name: '가상 주문이 완료됐어요' });
    const [first, second] = orderCalls();
    expect((second.body as OrderBody).items).toEqual([
      { productId: ID_COLA, quantity: 2 },
      { productId: ID_RAMEN, quantity: 3 },
    ]);
    expect(keyOf(second)).toBeDefined();
    expect(keyOf(second)).not.toBe(keyOf(first));
    expect(storedCart()).toEqual([]);
  });

  it('ROC-40: details.productIds는 대소문자를 구분하지 않고 맞춰 보며, 여러 상품이면 개수를 센다', async () => {
    serve([NOT_LISTED([ID_COLA.toUpperCase(), ID_RAMEN])]);
    renderWithCart([COLA, GIMBAP, RAMEN]);

    agreeAndPay(openCheckout());

    const alert = await findCheckoutAlert();
    expect(alert).toHaveTextContent('판매가 끝난 상품 2개를 장바구니에서 뺐어요.');
    expect(storedCart().map((row) => row.productId)).toEqual([ID_GIMBAP]);
  });

  it('ROC-40: 담은 상품이 모두 판매 종료면 남은 상품이 없다고 안내하고 다시 눌러도 주문을 보내지 않는다', async () => {
    serve([NOT_LISTED([ID_COLA, ID_GIMBAP])]);
    renderWithCart([COLA, GIMBAP]);

    agreeAndPay(openCheckout());

    const alert = await findCheckoutAlert();
    expect(alert).toHaveTextContent('판매가 끝난 상품 2개를 장바구니에서 뺐어요.');
    expect(alert).toHaveTextContent('남은 상품이 없어요');
    expect(storedCart()).toEqual([]);

    agreeAndPay();
    expect(orderCalls()).toHaveLength(1);
    expect(within(checkoutDialog()).getByRole('alert')).toHaveTextContent('결제할 상품이 없어요');
  });

  it.each([
    ['productIds가 없음', undefined],
    ['productIds가 빈 배열', []],
    ['장바구니에 없는 상품뿐', ['99999999-9999-4999-8999-999999999999']],
  ])('ROC-40: %s이면 장바구니는 그대로 두고 서버 message만 보인다', async (_, productIds) => {
    serve([NOT_LISTED(productIds)]);
    renderWithCart([COLA, GIMBAP]);

    agreeAndPay(openCheckout());

    expect(await findCheckoutAlert()).toHaveTextContent('진열 중이 아닌 상품이 있어요.');
    expect(storedCart()).toHaveLength(2);
  });
});

describe('Idempotency-Key 재사용 규칙 (ROC-40)', () => {
  it('ROC-40: 결과를 모를 때(응답 없음)는 주문이 접수됐을 수 있다는 안내를 보이고, 같은 내용으로 다시 보내면 같은 키를 쓴다', async () => {
    serve(['network-error']);
    renderWithCart([COLA]);

    agreeAndPay(openCheckout());

    expect(await findCheckoutAlert()).toHaveTextContent(ORDER_RESULT_UNKNOWN_MESSAGE);
    // 결과를 모르면 장바구니를 비우지 않는다.
    expect(storedCart()).toHaveLength(1);
    agreeAndPay();

    await screen.findByRole('dialog', { name: '가상 주문이 완료됐어요' });
    const [first, second] = orderCalls();
    expect(keyOf(first)).toBeDefined();
    expect(keyOf(second)).toBe(keyOf(first));
    expect(second.body).toEqual(first.body);
    expect(storedCart()).toEqual([]);
  });

  it.each([
    ['500', { status: 500, data: errorBody('INTERNAL_ERROR', '서버 내부 오류') }],
    ['502', { status: 502, data: undefined }],
    ['시간 초과', 'timeout' as const],
    ['2xx인데 본문이 이상함', { status: 201, data: { unexpected: true } }],
  ])('ROC-40: 결과를 모르는 경우(%s)도 같은 키로 다시 보낸다', async (_, reply) => {
    serve([reply]);
    renderWithCart([COLA]);

    agreeAndPay(openCheckout());
    expect(await findCheckoutAlert()).toHaveTextContent(ORDER_RESULT_UNKNOWN_MESSAGE);
    agreeAndPay();

    await screen.findByRole('dialog', { name: '가상 주문이 완료됐어요' });
    const [first, second] = orderCalls();
    expect(keyOf(second)).toBe(keyOf(first));
  });

  it('ROC-40: 결과를 모른 뒤 결제 수단 이름(payLabel)이 바뀌면 본문이 달라지므로 새 키를 쓴다', async () => {
    serve(['network-error']);
    renderWithCart([COLA]);

    const dialog = openCheckout();
    agreeAndPay(dialog);
    await findCheckoutAlert();
    fireEvent.click(within(checkoutDialog()).getByRole('radio', { name: /간편결제/ }));
    agreeAndPay();

    await screen.findByRole('dialog', { name: '가상 주문이 완료됐어요' });
    const [first, second] = orderCalls();
    expect((second.body as OrderBody).payLabel).toBe('네이버페이');
    expect(keyOf(second)).not.toBe(keyOf(first));
  });

  it('ROC-40: 결과를 모른 뒤 장바구니 내용(수량)이 바뀌면 새 키를 쓴다', async () => {
    serve(['network-error']);
    renderWithCart([COLA, GIMBAP]);

    agreeAndPay(openCheckout());
    await findCheckoutAlert();
    // 결제 모달을 닫고 장바구니에서 수량을 바꾼 뒤 다시 결제한다.
    fireEvent.click(within(checkoutDialog()).getByRole('button', { name: '닫기' }));
    const cart = screen.getByRole('dialog', { name: '장바구니' });
    fireEvent.click(within(cart).getByRole('button', { name: '제로 콜라 수량 늘리기' }));
    fireEvent.click(within(cart).getByRole('button', { name: /가상 결제하기$/ }));
    agreeAndPay();

    await screen.findByRole('dialog', { name: '가상 주문이 완료됐어요' });
    const [first, second] = orderCalls();
    expect((second.body as OrderBody).items[0]).toEqual({ productId: ID_COLA, quantity: 3 });
    expect(keyOf(second)).not.toBe(keyOf(first));
  });

  it('ROC-40: 결과를 모른 뒤 결제 모달을 닫았다가 같은 내용으로 다시 열어 결제하면 같은 키를 쓴다', async () => {
    serve(['network-error']);
    renderWithCart([COLA]);

    agreeAndPay(openCheckout());
    await findCheckoutAlert();
    fireEvent.click(within(checkoutDialog()).getByRole('button', { name: '닫기' }));
    fireEvent.click(
      within(screen.getByRole('dialog', { name: '장바구니' })).getByRole('button', {
        name: /가상 결제하기$/,
      }),
    );
    agreeAndPay();

    await screen.findByRole('dialog', { name: '가상 주문이 완료됐어요' });
    const [first, second] = orderCalls();
    expect(keyOf(second)).toBe(keyOf(first));
  });

  it.each([
    ['INVALID_QUANTITY', 400, '수량은 1개부터 99개까지 고를 수 있어요.'],
    ['INVALID_INPUT', 400, '한 번에 50종까지 주문할 수 있어요.'],
    ['CONSUMER_ONLY', 403, '소비자 계정으로만 주문할 수 있어요.'],
    ['ACCOUNT_WITHDRAWN', 403, '탈퇴한 계정이에요.'],
  ])(
    'ROC-40: %s 오류는 서버 message를 보이고, 다시 보낼 때는 새 키를 쓴다',
    async (code, status, message) => {
      serve([{ status, data: errorBody(code, message) }]);
      renderWithCart([COLA]);

      agreeAndPay(openCheckout());
      expect(await findCheckoutAlert()).toHaveTextContent(message);
      expect(storedCart()).toHaveLength(1);
      agreeAndPay();

      await screen.findByRole('dialog', { name: '가상 주문이 완료됐어요' });
      const [first, second] = orderCalls();
      expect(keyOf(second)).not.toBe(keyOf(first));
    },
  );

  it('ROC-40: 409 CONFLICT를 받으면 서버 message를 보이고 키를 버려 새 키로 다시 시도할 수 있다', async () => {
    serve([{ status: 409, data: errorBody('CONFLICT', '현재 상태와 맞지 않는 요청입니다.') }]);
    renderWithCart([COLA]);

    agreeAndPay(openCheckout());
    expect(await findCheckoutAlert()).toHaveTextContent('현재 상태와 맞지 않는 요청입니다.');
    agreeAndPay();

    await screen.findByRole('dialog', { name: '가상 주문이 완료됐어요' });
    const [first, second] = orderCalls();
    expect(keyOf(second)).not.toBe(keyOf(first));
  });

  it('ROC-40: 결과를 모른 채 같은 키로 다시 보냈을 때 409가 오면 그 키를 버린다(다음 시도는 새 키)', async () => {
    serve([
      'network-error',
      { status: 409, data: errorBody('CONFLICT', '현재 상태와 맞지 않는 요청입니다.') },
    ]);
    renderWithCart([COLA]);

    agreeAndPay(openCheckout());
    await findCheckoutAlert();
    agreeAndPay();
    await waitFor(() => expect(orderCalls()).toHaveLength(2));
    await within(await findCheckoutDialog()).findByText('현재 상태와 맞지 않는 요청입니다.');
    agreeAndPay();

    await screen.findByRole('dialog', { name: '가상 주문이 완료됐어요' });
    const [first, second, third] = orderCalls();
    expect(keyOf(second)).toBe(keyOf(first));
    expect(keyOf(third)).not.toBe(keyOf(second));
  });

  it('ROC-40: 주문이 성공한 뒤 다음 결제는 새 키를 쓴다(201 뒤에는 키를 버린다)', async () => {
    serve();
    renderWithCart([COLA]);

    agreeAndPay(openCheckout());
    const complete = await screen.findByRole('dialog', { name: '가상 주문이 완료됐어요' });
    fireEvent.click(within(complete).getByRole('button', { name: '쇼핑 계속하기' }));
    // 같은 상품을 다시 담아 같은 내용으로 한 번 더 결제한다(반복 구매는 새 주문이다).
    window.localStorage.setItem(CART_KEY, JSON.stringify([COLA]));
    window.dispatchEvent(new StorageEvent('storage', { key: CART_KEY }));
    agreeAndPay(openCheckout());

    await waitFor(() => expect(orderCalls()).toHaveLength(2));
    const [first, second] = orderCalls();
    expect(keyOf(second)).not.toBe(keyOf(first));
  });
});

describe('주소가 바뀔 때 (ROC-40)', () => {
  it('ROC-40: 결제 모달이 열린 채 주소가 바뀌면(뒤로 가기 등) 결제·장바구니 모달을 닫는다', () => {
    serve();
    renderWithCart([COLA]);
    openCheckout();

    fireEvent.click(screen.getByRole('button', { name: '이동 /shop' }));

    expect(screen.queryByRole('dialog', { name: '가상 주문·결제' })).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: '장바구니' })).not.toBeInTheDocument();
  });
});

describe('요청 중 주소·계정이 바뀐 뒤 응답이 올 때 (ROC-40 리뷰 반영)', () => {
  const OTHER_CART_KEY = 'rocket.cart.v1:consumer-2';
  const slow = (reply: MockApiReply): OrderReply => {
    const base = reply as { status: number; data?: unknown };
    return { ...base, delayMs: 40 };
  };
  const notListed = (productIds: string[]): MockApiReply => ({
    status: 400,
    data: errorBody('PRODUCT_NOT_LISTED', '진열 중이 아닌 상품이 있어요.', { productIds }),
  });

  function storedCartOf(key: string): Row[] {
    return JSON.parse(window.localStorage.getItem(key) ?? '[]') as Row[];
  }

  function switchToConsumer2() {
    act(() => {
      clearSession({ role: 'consumer', reason: 'logout' });
      signInAs('consumer-2');
    });
  }

  it('ROC-40: 요청 중 주소가 바뀐 뒤 판매 종료 응답이 오면 다른 화면 위에 오류를 띄우지 않고 모달을 닫되, 판매 종료 상품은 장바구니에서 뺀다', async () => {
    serve([slow(notListed([ID_GIMBAP]))]);
    renderWithCart([COLA, GIMBAP]);

    agreeAndPay(openCheckout());
    fireEvent.click(screen.getByRole('button', { name: '이동 /shop' }));

    await waitFor(() => expect(storedCart().map((row) => row.productId)).toEqual([ID_COLA]));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.queryByText(/판매가 끝난 상품/)).not.toBeInTheDocument();
  });

  it.each([
    ['400 업무 오류', { status: 400, data: errorBody('INVALID_QUANTITY', '수량 오류') }],
    ['500', { status: 500, data: errorBody('INTERNAL_ERROR', '서버 오류') }],
  ])(
    'ROC-40: 요청 중 주소가 바뀐 뒤 %s 응답이 와도 모달이 남지 않고 장바구니 모달도 열리지 않는다',
    async (_, reply) => {
      serve([slow(reply)]);
      renderWithCart([COLA]);

      agreeAndPay(openCheckout());
      fireEvent.click(screen.getByRole('button', { name: '이동 /shop' }));

      await act(() => new Promise((resolve) => setTimeout(resolve, 80)));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(storedCart()).toHaveLength(1);
    },
  );

  it('ROC-40: 요청 중 주소가 바뀐 뒤 결과 불명(500)으로 끝나도 키를 기억해, 같은 내용으로 다시 결제하면 같은 키를 쓴다', async () => {
    serve([slow({ status: 500, data: errorBody('INTERNAL_ERROR', '서버 오류') })]);
    renderWithCart([COLA]);

    agreeAndPay(openCheckout());
    fireEvent.click(screen.getByRole('button', { name: '이동 /shop' }));
    await act(() => new Promise((resolve) => setTimeout(resolve, 80)));
    agreeAndPay(openCheckout());

    await screen.findByRole('dialog', { name: '가상 주문이 완료됐어요' });
    const [first, second] = orderCalls();
    expect(keyOf(second)).toBe(keyOf(first));
  });

  it('ROC-40: 요청 중 주소가 바뀐 뒤 성공 응답이 오면 완료 화면을 보이고 주문한 상품을 뺀다', async () => {
    serve([
      (call) => ({ ...(createdFor(call) as { status: number; data: unknown }), delayMs: 40 }),
    ]);
    renderWithCart([COLA, GIMBAP]);

    agreeAndPay(openCheckout());
    fireEvent.click(screen.getByRole('button', { name: '이동 /shop' }));

    await screen.findByRole('dialog', { name: '가상 주문이 완료됐어요' });
    expect(storedCart()).toEqual([]);
  });

  it('ROC-40: 요청 중 다른 소비자로 바뀐 뒤 성공 응답이 오면 요청한 계정의 장바구니에서만 빼고 지금 계정의 장바구니는 건드리지 않는다', async () => {
    serve([
      (call) => ({ ...(createdFor(call) as { status: number; data: unknown }), delayMs: 40 }),
    ]);
    renderWithCart([COLA, GIMBAP]);
    window.localStorage.setItem(OTHER_CART_KEY, JSON.stringify([COLA, RAMEN]));

    agreeAndPay(openCheckout());
    switchToConsumer2();

    await waitFor(() => expect(storedCart()).toEqual([]));
    expect(storedCartOf(OTHER_CART_KEY).map((row) => row.productId)).toEqual([ID_COLA, ID_RAMEN]);
  });

  it('ROC-40: 요청 중 다른 소비자로 바뀐 뒤 판매 종료 응답이 와도 요청한 계정의 장바구니에서만 뺀다', async () => {
    serve([slow(notListed([ID_COLA]))]);
    renderWithCart([COLA, GIMBAP]);
    window.localStorage.setItem(OTHER_CART_KEY, JSON.stringify([COLA, RAMEN]));

    agreeAndPay(openCheckout());
    switchToConsumer2();

    await waitFor(() => expect(storedCart().map((row) => row.productId)).toEqual([ID_GIMBAP]));
    expect(storedCartOf(OTHER_CART_KEY).map((row) => row.productId)).toEqual([ID_COLA, ID_RAMEN]);
  });

  it('ROC-40: 요청 중 로그아웃한 뒤 성공 응답이 와도 요청한 계정의 장바구니에서 뺀다', async () => {
    serve([
      (call) => ({ ...(createdFor(call) as { status: number; data: unknown }), delayMs: 40 }),
    ]);
    renderWithCart([COLA, GIMBAP]);

    agreeAndPay(openCheckout());
    act(() => clearSession({ role: 'consumer', reason: 'logout' }));

    await waitFor(() => expect(storedCart()).toEqual([]));
  });
});
