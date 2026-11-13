import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RETRY_LATER_MESSAGE } from '../../api/apiError';
import { ORDER_RESULT_UNKNOWN_MESSAGE } from '../../components/checkout/checkoutMessages';
import App from '../../App';
import { AuthProvider } from '../../auth/AuthProvider';
import { clearSession, signIn } from '../../auth/session';
import { resetEventTrackerForTest } from '../../events/trackEvent';
import { createStaticAuthSource } from '../../auth/staticAuthSource';
import type { AuthState } from '../../auth/types';
import type { ProductDetail } from '../../components/shop/productTypes';
import { ROUTES } from '../../routes/paths';
import { makeAccessToken } from '../../test/accessTokens';
import { errorBody, mockApi, type MockApiCall, type MockApiReply } from '../../test/mockApi';
import {
  createTestQueryClient,
  LOCATION_TEST_ID,
  renderWithRouteSource,
  TEST_AUTH_STATES,
} from '../../test/renderWithRoute';
import { SHOP_CATEGORY_MOCKS } from './categoryMocks';
import { productDetailQueryKey } from './productQueryKeys';

const PRODUCT_ID = '3f6b2c1e-8a4d-4f7e-9b21-5c0d7e8a1f42';
const DETAIL_PATH = `/shop/products/${PRODUCT_ID}`;

const DETAIL: MockApiReply = {
  status: 200,
  data: {
    id: PRODUCT_ID,
    productType: 'upcoming',
    categoryId: 101,
    name: '불맛 마라 비빔면',
    price: 4500,
    unitLabel: '130g×4',
    imageUrl: '',
    description: '불향 가득한 마라 비빔면.\n4개입이에요.',
  },
};
/** 상세 응답을 화면 모양으로 옮긴 값(productType 없음). 캐시를 미리 채울 때 쓴다. */
const PRODUCT_DETAIL: ProductDetail = {
  id: PRODUCT_ID,
  categoryId: 101,
  name: '불맛 마라 비빔면',
  price: 4500,
  unitLabel: '130g×4',
  imageUrl: '',
  description: '불향 가득한 마라 비빔면.\n4개입이에요.',
};
const CATEGORIES_REPLY: MockApiReply = { status: 200, data: SHOP_CATEGORY_MOCKS };
/** 목 분류 목록의 소분류 '컵라면'(대분류 식품 > 중분류 라면/면류). */
const CUP_NOODLE_ID = SHOP_CATEGORY_MOCKS.items.find((item) => item.name === '컵라면')?.id ?? 0;
const OTHER_PRODUCT_ID = '9a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d';
const ACCEPTED: MockApiReply = { status: 202, data: { saved: ['e-1'], duplicates: [] } };
const NOT_FOUND: MockApiReply = {
  status: 404,
  data: errorBody('PRODUCT_NOT_FOUND', '없거나 내려간 상품이에요.'),
};

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
  vi.restoreAllMocks();
  clearSession();
  // 이벤트 모듈은 앱 전체에 하나라 묶음 타이머·쉬는 시간이 다음 테스트로 넘어가지 않게 정리한다(ROC-52).
  resetEventTrackerForTest();
  window.localStorage.clear();
});

/**
 * 이벤트 공통 모듈(trackEvent, ROC-52)은 요청 토큰과 같은 세션(session.ts)의 소비자 id로 보낸다.
 * 화면은 정적 인증 공급자로 그리므로, 소비자 상태면 같은 소비자로 세션에도 로그인해 둔다.
 */
function signInSessionAs(authState: AuthState) {
  if (authState.status !== 'authenticated' || authState.role !== 'consumer') return;
  signIn({
    role: 'consumer',
    accessToken: makeAccessToken({ role: 'consumer', sub: 'consumer-1' }),
    profileComplete: authState.profileComplete,
    consumer: { id: 'consumer-1', nickname: '소비자', ageGroup: '20s', gender: 'female' },
  });
}

function serve(detailReply: MockApiReply = DETAIL, eventsReply: MockApiReply = ACCEPTED) {
  server = mockApi((call) => (call.url === '/events' ? eventsReply : detailReply));
  return server;
}

function productCalls(calls: MockApiCall[]) {
  return calls.filter((call) => call.url.startsWith('/products/'));
}

function eventCalls(calls: MockApiCall[]) {
  return calls.filter((call) => call.url === '/events');
}

interface RenderOptions {
  isStrictMode?: boolean;
  locationState?: unknown;
  queryClient?: QueryClient;
  /** null이면 분류 캐시를 채우지 않아 GET /categories를 mockApi로 받는다. */
  categories?: null;
}

/** 다른 상품으로 옮겨 가는 상황을 만들려고 앱 안에서 주소를 바꾸는 버튼. */
function NavigateButton({ to }: { to: string }) {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => navigate(to)}>
      {`이동 ${to}`}
    </button>
  );
}

/** 같은 앱(같은 컨테이너 인스턴스)에서 상품 사이를 옮겨 다니며 그린다. */
function renderNavigableDetail(paths: readonly string[]) {
  signInSessionAs(TEST_AUTH_STATES.consumerComplete);
  return render(
    <QueryClientProvider client={createTestQueryClient()}>
      <AuthProvider source={createStaticAuthSource(TEST_AUTH_STATES.consumerComplete)}>
        <MemoryRouter initialEntries={[paths[0]]}>
          <App />
          {paths.map((path) => (
            <NavigateButton key={path} to={path} />
          ))}
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

function renderDetail(
  authState: AuthState = TEST_AUTH_STATES.consumerComplete,
  options: RenderOptions = {},
) {
  signInSessionAs(authState);
  return renderWithRouteSource(DETAIL_PATH, createStaticAuthSource(authState), options);
}

function findProductHeading() {
  return screen.findByRole('heading', { level: 1, name: '불맛 마라 비빔면' });
}

describe('ProductDetailContainer(SCR-007) 상세 조회 연동 (ROC-32)', () => {
  it('ROC-32: 상세에 들어가면 GET /products/{productId} 를 부르고, 불러오는 동안 자리표시를 보인 뒤 상품을 그린다', async () => {
    serve();

    renderDetail();

    expect(screen.getByText('상품 정보를 불러오는 중')).toBeInTheDocument();
    expect(await findProductHeading()).toBeInTheDocument();
    expect(screen.getAllByText('4,500원').length).toBeGreaterThan(0);
    expect(screen.getByText(/4개입이에요/)).toBeInTheDocument();
    expect(server?.calls[0]).toMatchObject({ method: 'GET', url: `/products/${PRODUCT_ID}` });
  });

  it('ROC-32: 없거나 내려간 상품(404 PRODUCT_NOT_FOUND)은 판매가 끝난 상품 안내를 보인다', async () => {
    serve(NOT_FOUND);

    renderDetail();

    expect(
      await screen.findByRole('heading', { level: 1, name: '판매가 끝난 상품이에요' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '장보기로 가기' })).toHaveAttribute('href', '/shop');
    expect(screen.queryByRole('button', { name: '다시 시도' })).not.toBeInTheDocument();
  });

  it('ROC-32: 상품 id 형식이 아니면 요청하지 않고 판매가 끝난 상품 안내를 보인다', async () => {
    serve();

    renderWithRouteSource(
      '/shop/products/abc',
      createStaticAuthSource(TEST_AUTH_STATES.consumerComplete),
    );

    expect(
      await screen.findByRole('heading', { level: 1, name: '판매가 끝난 상품이에요' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '다시 시도' })).not.toBeInTheDocument();
    expect(server?.calls).toEqual([]);
  });

  it('ROC-241: 상품 id 형식이 아니면 분류 목록(GET /categories)도 요청하지 않는다', async () => {
    serve();

    // 운영자 레이아웃은 분류를 받지 않으므로, 상세가 부르면 여기서 요청이 보인다.
    renderWithRouteSource('/shop/products/abc', createStaticAuthSource(TEST_AUTH_STATES.operator));

    expect(
      await screen.findByRole('heading', { level: 1, name: '판매가 끝난 상품이에요' }),
    ).toBeInTheDocument();
    expect(server?.calls).toEqual([]);
  });

  it('ROC-32: 연결 실패는 다시 시도 문구를 보이고, 다시 시도하면 다시 부른다', async () => {
    let shouldFail = true;
    server = mockApi((call) => {
      if (call.url === '/categories') return CATEGORIES_REPLY;
      if (!shouldFail) return DETAIL;
      shouldFail = false;
      return 'network-error';
    });

    renderDetail(TEST_AUTH_STATES.operator);

    expect(await screen.findByText(RETRY_LATER_MESSAGE)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));

    expect(await findProductHeading()).toBeInTheDocument();
    // 운영자 레이아웃은 분류를 부르지 않아 상세가 분류 목록(GET /categories)을 한 번 받는다(ROC-241).
    expect(productCalls(server.calls).map((call) => call.url)).toEqual([
      `/products/${PRODUCT_ID}`,
      `/products/${PRODUCT_ID}`,
    ]);
  });

  it('ROC-32: 다른 4xx 오류는 서버 문구를 그대로 보인다', async () => {
    serve({ status: 403, data: errorBody('FORBIDDEN', '장보기를 볼 수 없는 계정이에요.') });

    renderDetail();

    expect(await screen.findByText('장보기를 볼 수 없는 계정이에요.')).toBeInTheDocument();
  });

  it('ROC-32: 돌아갈 목록 주소는 라우터 상태의 listPath를 쓰고, 없으면 /shop 이다', async () => {
    serve();

    const { unmount } = renderDetail(TEST_AUTH_STATES.consumerComplete, {
      locationState: { listPath: '/shop?categoryId=101' },
    });
    await findProductHeading();
    const breadcrumb = screen.getByRole('navigation', { name: '경로' });
    expect(within(breadcrumb).getByRole('link', { name: '장보기' })).toHaveAttribute(
      'href',
      '/shop?categoryId=101',
    );
    unmount();

    renderDetail();
    await findProductHeading();
    expect(
      within(screen.getByRole('navigation', { name: '경로' })).getByRole('link', {
        name: '장보기',
      }),
    ).toHaveAttribute('href', '/shop');
  });

  it('ROC-32: 라우터 상태의 listPath가 외부 주소면 쓰지 않고 /shop 으로 돌아간다', async () => {
    serve();

    renderDetail(TEST_AUTH_STATES.consumerComplete, {
      locationState: { listPath: '//evil.test/shop' },
    });

    await findProductHeading();
    expect(
      within(screen.getByRole('navigation', { name: '경로' })).getByRole('link', {
        name: '장보기',
      }),
    ).toHaveAttribute('href', '/shop');
  });
});

describe('ProductDetailContainer 분류 경로 (ROC-241)', () => {
  const CUP_NOODLE_DETAIL: MockApiReply = {
    status: 200,
    data: { ...(DETAIL as { data: object }).data, categoryId: CUP_NOODLE_ID },
  };

  /** 분류 응답은 따로 정하고 상품·이벤트 응답은 기본값을 쓴다. */
  function serveWithCategories(categoriesReply: MockApiReply, detailReply = CUP_NOODLE_DETAIL) {
    server = mockApi((call) => {
      if (call.url === '/categories') return categoriesReply;
      return call.url === '/events' ? ACCEPTED : detailReply;
    });
    return server;
  }

  it('ROC-241: 상품의 분류 id로 GET /categories 목록에서 대 > 중 > 소 경로를 찾아 분류 줄에 보이고, 중분류 이름은 경로·모바일 제목에 쓴다', async () => {
    serveWithCategories(CATEGORIES_REPLY);

    renderDetail(TEST_AUTH_STATES.consumerComplete, { categories: null });

    await findProductHeading();
    expect((await screen.findAllByText('식품 > 라면/면류 > 컵라면')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('분류').length).toBeGreaterThan(0);
    expect(
      within(screen.getByRole('navigation', { name: '경로' })).getByText('라면/면류'),
    ).toBeInTheDocument();
    // 모바일 상단 제목(xl 미만에서 보이는 줄).
    expect(screen.getByText('라면/면류', { selector: 'p' })).toBeInTheDocument();
  });

  it('ROC-241: 소비자 레이아웃이 이미 받은 분류 목록(같은 캐시)을 쓰고 다시 요청하지 않는다', async () => {
    const { calls } = serveWithCategories('network-error');

    renderDetail(); // 기본은 분류 캐시를 미리 채운다.

    expect((await screen.findAllByText('식품 > 라면/면류 > 컵라면')).length).toBeGreaterThan(0);
    expect(calls.filter((call) => call.url === '/categories')).toEqual([]);
  });

  it('ROC-241: 운영자 레이아웃은 분류를 받지 않으므로 상세가 직접 GET /categories를 불러 경로를 보인다', async () => {
    const { calls } = serveWithCategories(CATEGORIES_REPLY);

    renderDetail(TEST_AUTH_STATES.operator);

    expect((await screen.findAllByText('식품 > 라면/면류 > 컵라면')).length).toBeGreaterThan(0);
    expect(calls.filter((call) => call.url === '/categories')).toHaveLength(1);
  });

  it('ROC-241: 분류 목록 조회가 실패해도 상품 정보는 그대로 보이고 분류 줄만 숨긴다', async () => {
    serveWithCategories({ status: 500, data: errorBody('INTERNAL_ERROR', '서버 오류') });

    renderDetail(TEST_AUTH_STATES.consumerComplete, { categories: null });

    await findProductHeading();
    await waitFor(() => expect(server?.calls.map((call) => call.url)).toContain('/categories'));
    expect(screen.getAllByText('4,500원').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: '장바구니 담기' })).toBeInTheDocument();
    expect(screen.queryByText('분류')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '다시 시도' })).not.toBeInTheDocument();
  });

  it('ROC-241: 분류 목록을 불러오는 동안에도 상품은 보이고 분류 줄은 아직 없다', async () => {
    serveWithCategories({ ...CATEGORIES_REPLY, delayMs: 200 } as MockApiReply);

    renderDetail(TEST_AUTH_STATES.consumerComplete, { categories: null });

    await findProductHeading();
    expect(screen.queryByText('분류')).not.toBeInTheDocument();
    expect((await screen.findAllByText('식품 > 라면/면류 > 컵라면')).length).toBeGreaterThan(0);
  });

  it('ROC-241: 목록에서 상품의 분류 id를 찾지 못하면 분류 줄을 숨긴다', async () => {
    serveWithCategories(CATEGORIES_REPLY, DETAIL); // DETAIL의 categoryId 101은 목록에 없다.

    renderDetail(TEST_AUTH_STATES.consumerComplete, { categories: null });

    await findProductHeading();
    await waitFor(() => expect(server?.calls.map((call) => call.url)).toContain('/categories'));
    expect(screen.queryByText('분류')).not.toBeInTheDocument();
    expect(
      within(screen.getByRole('navigation', { name: '경로' })).queryByText('라면/면류'),
    ).not.toBeInTheDocument();
  });
});

describe('ProductDetailContainer 역할별 동작 (ROC-32)', () => {
  it('ROC-32: 소비자는 담기·바로 구매를 할 수 있다(canPurchase)', async () => {
    serve();

    renderDetail(TEST_AUTH_STATES.consumerComplete);

    await findProductHeading();
    expect(screen.getByRole('button', { name: '장바구니 담기' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '바로 가상 구매' })).toBeInTheDocument();
  });

  it('ROC-32: 운영자는 담기·바로 구매 영역이 없다', async () => {
    serve();

    renderDetail(TEST_AUTH_STATES.operator);

    await findProductHeading();
    expect(screen.queryByRole('button', { name: '장바구니 담기' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '바로 가상 구매' })).not.toBeInTheDocument();
  });
});

describe('product_view 조회 이벤트 (ROC-32, FR-025)', () => {
  it('ROC-32: 소비자가 상세를 불러오면 POST /events 로 product_view 를 표시 가격과 함께 1건 보낸다', async () => {
    const { calls } = serve();

    renderDetail(TEST_AUTH_STATES.consumerComplete);

    await findProductHeading();
    await waitFor(() => expect(eventCalls(calls)).toHaveLength(1));
    const [call] = eventCalls(calls);
    expect(call.method).toBe('POST');
    expect(call.body).toMatchObject({
      events: [{ eventType: 'product_view', productId: PRODUCT_ID, presentedPrice: 4500 }],
    });
    const [event] = (call.body as { events: Record<string, unknown>[] }).events;
    expect(Object.keys(event).sort()).toEqual([
      'eventType',
      'id',
      'occurredAt',
      'presentedPrice',
      'productId',
    ]);
  });

  it('ROC-32: StrictMode(effect 두 번 실행)에서도 상세 1회 진입에 이벤트는 1건만 보낸다', async () => {
    const { calls } = serve();
    // 캐시에 상세가 이미 있으면 첫 마운트부터 product가 있어, StrictMode의 effect 이중 실행이 전송 effect에 걸린다.
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(productDetailQueryKey(PRODUCT_ID), PRODUCT_DETAIL);

    renderDetail(TEST_AUTH_STATES.consumerComplete, { isStrictMode: true, queryClient });

    await findProductHeading();
    await waitFor(() => expect(eventCalls(calls)).toHaveLength(1));
    // 늦게 한 건 더 가지 않는지 조회 요청이 모두 끝난 뒤 다시 확인한다.
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(eventCalls(calls)).toHaveLength(1);
  });

  it('ROC-32: 같은 상품을 다시 열면 다시 1건 보낸다', async () => {
    const { calls } = serve();

    const { unmount } = renderDetail(TEST_AUTH_STATES.consumerComplete);
    await findProductHeading();
    await waitFor(() => expect(eventCalls(calls)).toHaveLength(1));
    unmount();

    renderDetail(TEST_AUTH_STATES.consumerComplete);
    await findProductHeading();
    await waitFor(() => expect(eventCalls(calls)).toHaveLength(2));
  });

  it('ROC-32: 운영자는 product_view 를 보내지 않는다', async () => {
    const { calls } = serve();

    renderDetail(TEST_AUTH_STATES.operator);

    await findProductHeading();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(eventCalls(calls)).toHaveLength(0);
  });

  it('ROC-32: 상세 조회가 실패하면 이벤트를 보내지 않는다', async () => {
    const { calls } = serve(NOT_FOUND);

    renderDetail(TEST_AUTH_STATES.consumerComplete);

    await screen.findByRole('heading', { level: 1, name: '판매가 끝난 상품이에요' });
    expect(eventCalls(calls)).toHaveLength(0);
  });

  it('ROC-32: 이벤트 전송이 실패해도 화면은 그대로이고 console.warn 만 남긴다(재시도 없음)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { calls } = serve(DETAIL, { status: 403, data: errorBody('CONSUMER_ONLY', '소비자만') });

    renderDetail(TEST_AUTH_STATES.consumerComplete);

    await findProductHeading();
    await waitFor(() => expect(warn).toHaveBeenCalledTimes(1));
    expect(warn.mock.calls[0]).toContain('CONSUMER_ONLY');
    expect(screen.getByRole('heading', { level: 1, name: '불맛 마라 비빔면' })).toBeInTheDocument();
    expect(screen.queryByText(RETRY_LATER_MESSAGE)).not.toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(eventCalls(calls)).toHaveLength(1);
  });
});

describe('ProductDetailContainer 검토 보완 (ROC-32)', () => {
  it('ROC-32: 상품을 보는 중 다시 조회가 연결 실패로 끝나도 보던 상품을 그대로 둔다', async () => {
    const queryClient = createTestQueryClient();
    let shouldFail = false;
    server = mockApi((call) => {
      if (call.url === '/events') return ACCEPTED;
      return shouldFail ? 'network-error' : DETAIL;
    });

    renderDetail(TEST_AUTH_STATES.consumerComplete, { queryClient });
    await findProductHeading();

    shouldFail = true;
    await act(() => queryClient.refetchQueries());
    // 조회 결과 알림은 묶어서 늦게 반영되므로, 화면이 다시 그려질 시간을 둔다.
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));

    expect(screen.getByRole('heading', { level: 1, name: '불맛 마라 비빔면' })).toBeInTheDocument();
    expect(screen.queryByText(RETRY_LATER_MESSAGE)).not.toBeInTheDocument();
  });

  it('ROC-32: A 상품 → 불러오지 못한 B 상품 → A 상품으로 다시 오면 A의 product_view 를 다시 1건 보낸다', async () => {
    const otherPath = `/shop/products/${OTHER_PRODUCT_ID}`;
    const { calls } = (server = mockApi((call) => {
      if (call.url === '/events') return ACCEPTED;
      return call.url.endsWith(OTHER_PRODUCT_ID) ? NOT_FOUND : DETAIL;
    }));

    renderNavigableDetail([DETAIL_PATH, otherPath]);
    await findProductHeading();
    await waitFor(() => expect(eventCalls(calls)).toHaveLength(1));

    fireEvent.click(screen.getByRole('button', { name: `이동 ${otherPath}` }));
    await screen.findByRole('heading', { level: 1, name: '판매가 끝난 상품이에요' });

    fireEvent.click(screen.getByRole('button', { name: `이동 ${DETAIL_PATH}` }));
    await findProductHeading();

    await waitFor(() => expect(eventCalls(calls)).toHaveLength(2));
    expect(eventCalls(calls).map((call) => call.body)).toEqual([
      { events: [expect.objectContaining({ productId: PRODUCT_ID })] },
      { events: [expect.objectContaining({ productId: PRODUCT_ID })] },
    ]);
  });
});

describe('바로 구매 주문 연동 (ROC-34)', () => {
  const ORDER_ID = '6a1f0c2d-3b4e-4f5a-8b6c-7d8e9f0a1b2c';
  const CREATED: MockApiReply = {
    status: 201,
    data: {
      id: ORDER_ID,
      orderNo: 'VO-20261030-0001',
      purchasePath: 'direct',
      totalAmount: 9000,
      payLabel: '새벽카드',
      items: [
        {
          productId: PRODUCT_ID,
          productName: '불맛 마라 비빔면',
          presentedPrice: 4500,
          quantity: 2,
          imageUrl: null,
          productStatus: 'listed',
          productType: 'existing',
          priceRating: null,
        },
      ],
      createdAt: '2026-10-30T01:02:03.456Z',
    },
  };

  function orderCalls(calls: MockApiCall[]) {
    return calls.filter((call) => call.url === '/virtual-orders');
  }

  /** 상세 → 수량 2 → 바로 구매 → 동의 → 결제하기까지 누른다. */
  async function submitBuyNow({ isFirstOpen = true } = {}) {
    if (isFirstOpen) {
      await findProductHeading();
      fireEvent.click(screen.getAllByRole('button', { name: '수량 늘리기' })[0]);
    }
    fireEvent.click(screen.getByRole('button', { name: '바로 구매' }));
    const dialog = screen.getByRole('dialog', { name: '가상 주문·결제' });
    fireEvent.click(within(dialog).getByRole('checkbox', { name: /가상 결제임을 확인했습니다/ }));
    fireEvent.click(within(dialog).getByRole('button', { name: '9,000원 가상 결제하기' }));
  }

  function serveOrder(orderReply: () => MockApiReply) {
    server = mockApi((call) => {
      if (call.url === '/events') return ACCEPTED;
      if (call.url === '/virtual-orders') return orderReply();
      return DETAIL;
    });
    return server;
  }

  it('ROC-34: 결제하기를 누르면 POST /virtual-orders 에 direct·상품 id·수량·결제 수단 이름과 Idempotency-Key를 보내고, 성공하면 완료 모달에 주문번호와 실제 지출 0원을 보인다', async () => {
    const { calls } = serveOrder(() => CREATED);

    renderDetail();
    await submitBuyNow();

    const complete = await screen.findByRole('dialog', { name: '가상 주문이 완료됐어요' });
    expect(within(complete).getByText('VO-20261030-0001')).toBeInTheDocument();
    expect(within(complete).getByText('새벽카드 (가상)')).toBeInTheDocument();
    expect(within(complete).getByText('9,000원')).toBeInTheDocument();
    expect(within(complete).getByText('실제로 나간 돈')).toBeInTheDocument();
    expect(within(complete).getByText('0원')).toBeInTheDocument();
    expect(within(complete).getByText('실제로 결제되거나 배송되지 않아요.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: '가상 주문·결제' })).not.toBeInTheDocument();

    const [call] = orderCalls(calls);
    expect(call.method).toBe('POST');
    expect(call.body).toEqual({
      purchasePath: 'direct',
      items: [{ productId: PRODUCT_ID, quantity: 2 }],
      payLabel: '새벽카드',
    });
    expect(call.headers.get('Idempotency-Key')).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it('ROC-34: 요청 중에는 처리 중 단계를 보이고 닫을 수 없다', async () => {
    serveOrder(() => ({ ...CREATED, delayMs: 50 }) as MockApiReply);

    renderDetail();
    await submitBuyNow();

    const processing = await screen.findByRole('dialog', { name: '가상 결제 진행 중' });
    expect(within(processing).queryByRole('button', { name: '닫기' })).not.toBeInTheDocument();
    expect(
      await screen.findByRole('dialog', { name: '가상 주문이 완료됐어요' }),
    ).toBeInTheDocument();
  });

  it('ROC-34: 실패하면 결제 모달로 돌아와 서버 문구·요청 ID를 보이고, 다시 누르면 같은 Idempotency-Key로 보낸다', async () => {
    let shouldFail = true;
    const { calls } = serveOrder(() => {
      if (!shouldFail) return CREATED;
      shouldFail = false;
      return { status: 400, data: errorBody('PRODUCT_NOT_LISTED', '진열 중이 아닌 상품입니다.') };
    });

    renderDetail();
    await submitBuyNow();

    const dialog = await screen.findByRole('dialog', { name: '가상 주문·결제' });
    expect(await within(dialog).findByText('진열 중이 아닌 상품입니다.')).toBeInTheDocument();
    expect(within(dialog).getByText(/req_test/)).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: '9,000원 가상 결제하기' }));
    expect(
      await screen.findByRole('dialog', { name: '가상 주문이 완료됐어요' }),
    ).toBeInTheDocument();

    const [first, second] = orderCalls(calls);
    expect(second.headers.get('Idempotency-Key')).toBe(first.headers.get('Idempotency-Key'));
  });

  it('ROC-34: 결제하기를 같은 렌더 안에서 두 번 눌러도 주문은 1건만 보낸다', async () => {
    const { calls } = serveOrder(() => ({ ...CREATED, delayMs: 50 }) as MockApiReply);

    renderDetail();
    await findProductHeading();
    fireEvent.click(screen.getAllByRole('button', { name: '수량 늘리기' })[0]);
    fireEvent.click(screen.getByRole('button', { name: '바로 구매' }));
    const dialog = screen.getByRole('dialog', { name: '가상 주문·결제' });
    fireEvent.click(within(dialog).getByRole('checkbox', { name: /가상 결제임을 확인했습니다/ }));
    const pay = within(dialog).getByRole('button', { name: '9,000원 가상 결제하기' });
    fireEvent.click(pay);
    fireEvent.click(pay);

    await screen.findByRole('dialog', { name: '가상 주문이 완료됐어요' });
    expect(orderCalls(calls)).toHaveLength(1);
  });

  it.each([
    ['응답 시간 초과', 'timeout' as MockApiReply],
    ['연결 실패', 'network-error' as MockApiReply],
    ['게이트웨이 오류(504)', { status: 504, data: '<html>Gateway Timeout</html>' } as MockApiReply],
  ])('ROC-34: %s처럼 결과를 알 수 없으면 주문이 접수됐을 수 있다고 안내한다', async (_, reply) => {
    serveOrder(() => reply);

    renderDetail();
    await submitBuyNow();

    const dialog = await screen.findByRole('dialog', { name: '가상 주문·결제' });
    expect(await within(dialog).findByText(ORDER_RESULT_UNKNOWN_MESSAGE)).toBeInTheDocument();
    expect(within(dialog).queryByText(RETRY_LATER_MESSAGE)).not.toBeInTheDocument();
  });

  it('ROC-34: 요청 중에는 Escape로도 결제 창을 닫을 수 없다', async () => {
    serveOrder(() => ({ ...CREATED, delayMs: 50 }) as MockApiReply);

    renderDetail();
    await submitBuyNow();

    const processing = await screen.findByRole('dialog', { name: '가상 결제 진행 중' });
    fireEvent.keyDown(processing, { key: 'Escape' });
    fireEvent(
      processing.closest('dialog') ?? processing,
      new Event('cancel', { cancelable: true }),
    );
    expect(screen.getByRole('dialog', { name: '가상 결제 진행 중' })).toBeInTheDocument();
    expect(
      await screen.findByRole('dialog', { name: '가상 주문이 완료됐어요' }),
    ).toBeInTheDocument();
  });

  it('ROC-34: 완료 모달을 닫고 다시 바로 구매하면 이전 완료 모달 없이 새 Idempotency-Key로 보낸다', async () => {
    const { calls } = serveOrder(() => CREATED);

    renderDetail();
    await submitBuyNow();
    const complete = await screen.findByRole('dialog', { name: '가상 주문이 완료됐어요' });
    fireEvent.click(within(complete).getByRole('button', { name: '쇼핑 계속하기' }));

    fireEvent.click(screen.getByRole('button', { name: '바로 구매' }));
    expect(
      screen.queryByRole('dialog', { name: '가상 주문이 완료됐어요' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: '가상 주문·결제' })).toBeInTheDocument();
    const dialog = screen.getByRole('dialog', { name: '가상 주문·결제' });
    fireEvent.click(within(dialog).getByRole('checkbox', { name: /가상 결제임을 확인했습니다/ }));
    fireEvent.click(within(dialog).getByRole('button', { name: '9,000원 가상 결제하기' }));
    await screen.findByRole('dialog', { name: '가상 주문이 완료됐어요' });

    const [first, second] = orderCalls(calls);
    expect(second.headers.get('Idempotency-Key')).not.toBe(first.headers.get('Idempotency-Key'));
  });

  it('ROC-34: 응답을 받은 5xx는 통일된 다시 시도 문구를 보이고 주문을 다시 보내지 않는다(재시도 없음)', async () => {
    const { calls } = serveOrder(() => ({
      status: 500,
      data: errorBody('INTERNAL_ERROR', '내부 오류 상세'),
    }));

    renderDetail();
    await submitBuyNow();

    const dialog = await screen.findByRole('dialog', { name: '가상 주문·결제' });
    expect(await within(dialog).findByText(RETRY_LATER_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByText('내부 오류 상세')).not.toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(orderCalls(calls)).toHaveLength(1);
  });

  it('ROC-34: 결제 모달을 닫았다 다시 열면 이전 오류는 사라지고 새 Idempotency-Key로 보낸다', async () => {
    let shouldFail = true;
    const { calls } = serveOrder(() => {
      if (!shouldFail) return CREATED;
      shouldFail = false;
      return 'network-error';
    });

    renderDetail();
    await submitBuyNow();
    const dialog = await screen.findByRole('dialog', { name: '가상 주문·결제' });
    await within(dialog).findByText(ORDER_RESULT_UNKNOWN_MESSAGE);

    fireEvent.click(within(dialog).getByRole('button', { name: '닫기' }));
    await submitBuyNow({ isFirstOpen: false });
    expect(screen.queryByText(ORDER_RESULT_UNKNOWN_MESSAGE)).not.toBeInTheDocument();
    await screen.findByRole('dialog', { name: '가상 주문이 완료됐어요' });

    const [first, second] = orderCalls(calls);
    expect(second.headers.get('Idempotency-Key')).not.toBe(first.headers.get('Idempotency-Key'));
  });

  it('ROC-34: 완료 모달의 쇼핑 계속하기를 누르면 모달이 닫히고 상세 화면으로 돌아간다', async () => {
    serveOrder(() => CREATED);

    renderDetail();
    await submitBuyNow();
    const complete = await screen.findByRole('dialog', { name: '가상 주문이 완료됐어요' });
    expect(within(complete).getByRole('link', { name: /주문 내역/ })).toHaveAttribute(
      'href',
      ROUTES.myPage.path,
    );

    fireEvent.click(within(complete).getByRole('button', { name: '쇼핑 계속하기' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: '불맛 마라 비빔면' })).toBeInTheDocument();
    expect(screen.getByTestId(LOCATION_TEST_ID)).toHaveTextContent(DETAIL_PATH);
  });

  it('ROC-34: 브라우저는 virtual_purchase 이벤트를 보내지 않는다(서버가 주문과 함께 기록)', async () => {
    const { calls } = serveOrder(() => CREATED);

    renderDetail();
    await submitBuyNow();
    await screen.findByRole('dialog', { name: '가상 주문이 완료됐어요' });

    // 이벤트는 묶음 대기(ROC-52) 뒤에 가므로 조회 이벤트가 도착할 때까지 기다린 뒤 확인한다.
    const eventTypes = () =>
      eventCalls(calls).flatMap((call) =>
        (call.body as { events: { eventType: string }[] }).events.map((event) => event.eventType),
      );
    await waitFor(() => expect(eventTypes()).toEqual(['product_view']));
  });

  it('ROC-40: 주문이 성공하면 마이페이지 주문 목록 조회를 무효화한다(바로 구매도 내 주문 내역에 보이도록)', async () => {
    serveOrder(() => CREATED);
    const queryClient = createTestQueryClient();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');

    renderDetail(TEST_AUTH_STATES.consumerComplete, { queryClient });
    await submitBuyNow();
    await screen.findByRole('dialog', { name: '가상 주문이 완료됐어요' });

    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['virtual-orders'] });
  });

  it('ROC-40: 주문이 실패하면 주문 목록 조회를 무효화하지 않는다', async () => {
    serveOrder(() => ({
      status: 400,
      data: errorBody('PRODUCT_NOT_LISTED', '진열 중이 아닙니다.'),
    }));
    const queryClient = createTestQueryClient();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');

    renderDetail(TEST_AUTH_STATES.consumerComplete, { queryClient });
    await submitBuyNow();
    await screen.findByText('진열 중이 아닙니다.');

    expect(invalidate).not.toHaveBeenCalledWith({ queryKey: ['virtual-orders'] });
  });
});
