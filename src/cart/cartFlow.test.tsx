import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { AuthProvider } from '../auth/AuthProvider';
import { CATEGORIES_QUERY_KEY } from '../api/categories';
import { clearSession, signIn } from '../auth/session';
import { createStaticAuthSource } from '../auth/staticAuthSource';
import type { AuthState } from '../auth/types';
import { resetEventTrackerForTest } from '../events/trackEvent';
import { SHOP_CATEGORY_MOCKS } from '../pages/shop/categoryMocks';
import { productDetailQueryKey } from '../pages/shop/productQueryKeys';
import { makeAccessToken } from '../test/accessTokens';
import { mockApi, type MockApiCall } from '../test/mockApi';
import {
  createTestQueryClient,
  renderWithRouteSource,
  TEST_AUTH_STATES,
} from '../test/renderWithRoute';
import { resetCartStoreForTest } from './cartStore';

const PRODUCT_ID = '3f6b2c1e-8a4d-4f7e-9b21-5c0d7e8a1f42';
const DETAIL_PATH = `/shop/products/${PRODUCT_ID}`;
const CART_KEY = 'rocket.cart.v1:consumer-1';
const PRODUCT_NAME = '불맛 마라 비빔면';
const QUANTITY_GROUP = `${PRODUCT_NAME} 수량`;

const DETAIL = {
  id: PRODUCT_ID,
  categoryId: 101,
  name: PRODUCT_NAME,
  price: 4500,
  unitLabel: '130g×4',
  imageUrl: '',
  description: '불향 가득한 마라 비빔면.',
};

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
  vi.restoreAllMocks();
  clearSession();
  resetEventTrackerForTest();
  resetCartStoreForTest();
  window.localStorage.clear();
});

function serve() {
  server = mockApi((call) =>
    call.url === '/events'
      ? { status: 202, data: { saved: [], duplicates: [] } }
      : { status: 200, data: { ...DETAIL, productType: 'upcoming' } },
  );
  return server;
}

function signInSessionAs(consumerId: string) {
  signIn({
    role: 'consumer',
    accessToken: makeAccessToken({ role: 'consumer', sub: consumerId }),
    profileComplete: true,
    consumer: { id: consumerId, nickname: '소비자', ageGroup: '20s', gender: 'female' },
  });
}

/** 상세 조회를 미리 채워 두면 불러오는 중 단계 없이 바로 그려진다(새로고침 시나리오를 짧게 만든다). */
function renderDetail(authState: AuthState = TEST_AUTH_STATES.consumerComplete) {
  const queryClient: QueryClient = createTestQueryClient();
  queryClient.setQueryData(productDetailQueryKey(PRODUCT_ID), DETAIL);
  return renderWithRouteSource(DETAIL_PATH, createStaticAuthSource(authState), { queryClient });
}

/** 열린 장바구니 모달을 둔 채 앱 안에서 주소를 바꾸는 버튼(모달 밖 조작을 흉내 낸다). */
function NavigateButton({ to }: { to: string }) {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => void navigate(to)}>
      {`이동 ${to}`}
    </button>
  );
}

function renderNavigableDetail(extraPath: string) {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(productDetailQueryKey(PRODUCT_ID), DETAIL);
  queryClient.setQueryData(CATEGORIES_QUERY_KEY, SHOP_CATEGORY_MOCKS);
  const source = createStaticAuthSource(TEST_AUTH_STATES.consumerComplete);
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider source={source}>
        <MemoryRouter initialEntries={[DETAIL_PATH]}>
          <App />
          <NavigateButton to={extraPath} />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

function sentEvents(calls: MockApiCall[]) {
  return calls
    .filter((call) => call.url === '/events')
    .flatMap((call) => (call.body as { events: Record<string, unknown>[] }).events);
}

function cartAddEvents(calls: MockApiCall[]) {
  return sentEvents(calls).filter((event) => event.eventType === 'cart_add');
}

function clickAddToCart() {
  fireEvent.click(screen.getAllByRole('button', { name: '장바구니 담기' })[0]);
}

function clickIncrease() {
  fireEvent.click(screen.getAllByRole('button', { name: '수량 늘리기' })[0]);
}

function cartDialog() {
  return screen.getByRole('dialog', { name: '장바구니' });
}

/** 담기는 장바구니 모달을 열지 않는다(ROC-258). 모달은 헤더(모바일도 공통 모바일 헤더)의 장바구니 버튼으로만 연다. */
function openCartFromHeader() {
  fireEvent.click(screen.getAllByRole('button', { name: /^장바구니(, [0-9]+개 담김)?$/ })[0]);
  return cartDialog();
}

const ADDED_TOAST_MESSAGE = '장바구니에 담았어요';

/** 담은 뒤 알림 영역(role="status")에 보이는 문구. */
function addedToast() {
  return screen.getByText(ADDED_TOAST_MESSAGE).closest('[role="status"]');
}

function expectNoCartOrCheckout() {
  expect(screen.queryByRole('dialog', { name: '장바구니' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: '가상 결제하기' })).not.toBeInTheDocument();
}

function storedCart(): unknown {
  return JSON.parse(window.localStorage.getItem(CART_KEY) ?? 'null');
}

function cartRow(quantity: number) {
  return { productId: PRODUCT_ID, productName: PRODUCT_NAME, price: 4500, quantity, imageUrl: '' };
}

describe('상세 담기 → 로컬 장바구니·cart_add (ROC-38)', () => {
  it('ROC-38·ROC-258: 장바구니 담기를 누르면 상품이 저장되고 cart_add 를 1건 보내며, 장바구니 모달 없이 담았다는 알림만 보인다', async () => {
    const { calls } = serve();
    signInSessionAs('consumer-1');
    renderDetail();

    clickAddToCart();

    expectNoCartOrCheckout();
    expect(addedToast()).toBeInTheDocument();
    expect(storedCart()).toEqual([cartRow(1)]);
    // 헤더 배지가 담은 상품 종류 수를 보인다.
    expect(screen.getAllByRole('button', { name: '장바구니, 1개 담김' }).length).toBeGreaterThan(0);
    const dialog = openCartFromHeader();
    expect(within(dialog).getByText(PRODUCT_NAME)).toBeInTheDocument();
    expect(within(dialog).getByRole('group', { name: QUANTITY_GROUP })).toHaveTextContent('1');
    await waitFor(() => expect(cartAddEvents(calls)).toHaveLength(1));
    const [event] = cartAddEvents(calls);
    // quantity를 넣으면 서버가 400으로 거부한다. presentedPrice는 상세에 보인 가격이다.
    expect(Object.keys(event).sort()).toEqual([
      'eventType',
      'id',
      'occurredAt',
      'presentedPrice',
      'productId',
    ]);
    expect(event).toMatchObject({ productId: PRODUCT_ID, presentedPrice: 4500 });
  });

  it('ROC-38: 수량 3을 골라 한 번에 담아도 cart_add 는 1건이다', async () => {
    const { calls } = serve();
    signInSessionAs('consumer-1');
    renderDetail();

    clickIncrease();
    clickIncrease();
    clickAddToCart();

    expect(
      within(openCartFromHeader()).getByRole('group', { name: QUANTITY_GROUP }),
    ).toHaveTextContent('3');
    await waitFor(() => expect(cartAddEvents(calls)).toHaveLength(1));
  });

  it('ROC-38: 같은 상품을 다시 담으면 한 행으로 합치고 담을 때마다 cart_add 를 보낸다', async () => {
    const { calls } = serve();
    signInSessionAs('consumer-1');
    renderDetail();

    clickAddToCart();
    clickIncrease();
    clickAddToCart();

    const dialog = openCartFromHeader();
    expect(within(dialog).getAllByRole('group', { name: QUANTITY_GROUP })).toHaveLength(1);
    expect(within(dialog).getByRole('group', { name: QUANTITY_GROUP })).toHaveTextContent('3');
    await waitFor(() => expect(cartAddEvents(calls)).toHaveLength(2));
  });

  it('ROC-38·ROC-258: 이미 99개라 수량이 늘지 않아도 같은 알림만 보이고 모달·cart_add 는 없다', async () => {
    const { calls } = serve();
    signInSessionAs('consumer-1');
    window.localStorage.setItem(CART_KEY, JSON.stringify([cartRow(99)]));
    renderDetail();

    clickAddToCart();

    expectNoCartOrCheckout();
    expect(addedToast()).toBeInTheDocument();
    expect(storedCart()).toEqual([cartRow(99)]);
    // 같은 묶음에 실렸다면 product_view 와 함께 나간다. 그것이 나간 뒤에도 cart_add 는 없어야 한다.
    await waitFor(() => expect(sentEvents(calls).length).toBeGreaterThan(0));
    expect(cartAddEvents(calls)).toHaveLength(0);
  });

  it('ROC-38: 새로고침해도 장바구니가 유지되고 헤더 배지와 모달에 보인다', async () => {
    const { calls } = serve();
    signInSessionAs('consumer-1');
    renderDetail();
    clickIncrease();
    clickAddToCart();
    await waitFor(() => expect(cartAddEvents(calls)).toHaveLength(1));

    // 새로고침: 화면과 메모리 사본이 사라지고, 로그인은 복원되며 저장소는 남는다.
    cleanup();
    resetCartStoreForTest();
    clearSession();
    signInSessionAs('consumer-1');
    renderDetail();

    expect(
      within(openCartFromHeader()).getByRole('group', { name: QUANTITY_GROUP }),
    ).toHaveTextContent('2');
    expect(cartAddEvents(calls)).toHaveLength(1);
  });

  it('ROC-38: 모달에서 수량을 바꾸면 저장하고, 0으로 줄이면 빼서 빈 장바구니 안내를 보인다. 이벤트는 더 보내지 않는다', async () => {
    const { calls } = serve();
    signInSessionAs('consumer-1');
    renderDetail();
    clickAddToCart();
    await waitFor(() => expect(cartAddEvents(calls)).toHaveLength(1));

    const dialog = openCartFromHeader();
    fireEvent.click(within(dialog).getByRole('button', { name: `${QUANTITY_GROUP} 늘리기` }));
    expect(storedCart()).toEqual([cartRow(2)]);
    fireEvent.click(within(dialog).getByRole('button', { name: `${PRODUCT_NAME} 수량 줄이기` }));
    fireEvent.click(
      within(dialog).getByRole('button', { name: `${PRODUCT_NAME} 장바구니에서 빼기` }),
    );

    expect(within(dialog).getByText('장바구니가 비어 있습니다.')).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: '장보기로 가기' })).toBeInTheDocument();
    expect(storedCart()).toEqual([]);
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(cartAddEvents(calls)).toHaveLength(1);
  });

  it('ROC-264: 모달의 삭제 버튼은 수량이 2 이상이어도 상품을 통째로 빼고 저장도 비우며, 이벤트는 더 보내지 않는다', async () => {
    const { calls } = serve();
    signInSessionAs('consumer-1');
    renderDetail();
    clickAddToCart();
    await waitFor(() => expect(cartAddEvents(calls)).toHaveLength(1));

    const dialog = openCartFromHeader();
    fireEvent.click(within(dialog).getByRole('button', { name: `${QUANTITY_GROUP} 늘리기` }));
    expect(storedCart()).toEqual([cartRow(2)]);
    fireEvent.click(
      within(dialog).getByRole('button', { name: `${PRODUCT_NAME} 장바구니에서 삭제` }),
    );

    expect(within(dialog).getByText('장바구니가 비어 있습니다.')).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: '장보기로 가기' })).toHaveFocus();
    expect(storedCart()).toEqual([]);
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(cartAddEvents(calls)).toHaveLength(1);
    expect(calls.filter((call) => call.url === '/events')).toHaveLength(1);
  });

  it('ROC-38: 다른 계정으로 로그인하면 앞 계정의 장바구니가 보이지 않는다', () => {
    serve();
    signInSessionAs('consumer-1');
    renderDetail();
    clickAddToCart();
    cleanup();

    clearSession({ role: 'consumer', reason: 'logout' });
    signInSessionAs('consumer-2');
    renderDetail();

    expect(screen.queryByRole('button', { name: /장바구니, \d+개 담김/ })).not.toBeInTheDocument();
    expect(window.localStorage.getItem(CART_KEY)).not.toBeNull();
  });

  it('ROC-38: 운영자에게는 담기·장바구니가 없고 저장도 하지 않는다', async () => {
    serve();
    signIn({
      role: 'operator',
      accessToken: makeAccessToken({ role: 'operator', sub: 'operator-1' }),
      operator: { id: 'operator-1', loginId: 'admin' },
    });
    renderDetail(TEST_AUTH_STATES.operator);

    await screen.findByRole('heading', { level: 1, name: PRODUCT_NAME });
    expect(screen.queryByRole('button', { name: '장바구니 담기' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '장바구니' })).not.toBeInTheDocument();
    expect(window.localStorage.length).toBe(0);
  });

  it('ROC-38: 98개에서 3개를 담으면 99로 맞춰지고 cart_add 는 1건이며, 99개에서 다시 담아도 늘지 않아 더 보내지 않는다', async () => {
    const { calls } = serve();
    signInSessionAs('consumer-1');
    window.localStorage.setItem(CART_KEY, JSON.stringify([cartRow(98)]));
    renderDetail();

    clickIncrease();
    clickIncrease();
    clickAddToCart();

    expectNoCartOrCheckout();
    expect(storedCart()).toEqual([cartRow(99)]);
    expect(
      within(openCartFromHeader()).getByRole('group', { name: QUANTITY_GROUP }),
    ).toHaveTextContent('99');
    fireEvent.click(within(cartDialog()).getByRole('button', { name: '닫기' }));
    clickAddToCart();

    expect(storedCart()).toEqual([cartRow(99)]);
    await waitFor(() => expect(sentEvents(calls).length).toBeGreaterThan(0));
    expect(cartAddEvents(calls)).toHaveLength(1);
  });

  it('ROC-38: 장바구니 모달을 연 채 다른 소비자 화면으로 이동하면 모달이 닫힌다', async () => {
    serve();
    signInSessionAs('consumer-1');
    renderNavigableDetail('/shop');
    clickAddToCart();
    openCartFromHeader();
    expect(cartDialog()).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '이동 /shop' }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: '장바구니' })).toBeNull());
  });
});
