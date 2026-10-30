import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RETRY_LATER_MESSAGE } from '../../api/apiError';
import { createStaticAuthSource } from '../../auth/staticAuthSource';
import type { AuthState } from '../../auth/types';
import { errorBody, mockApi, type MockApiCall, type MockApiReply } from '../../test/mockApi';
import { renderWithRouteSource, TEST_AUTH_STATES } from '../../test/renderWithRoute';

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
});

function serve(detailReply: MockApiReply = DETAIL, eventsReply: MockApiReply = ACCEPTED) {
  server = mockApi((call) => (call.url === '/events' ? eventsReply : detailReply));
  return server;
}

function eventCalls(calls: MockApiCall[]) {
  return calls.filter((call) => call.url === '/events');
}

interface RenderOptions {
  isStrictMode?: boolean;
  locationState?: unknown;
}

function renderDetail(
  authState: AuthState = TEST_AUTH_STATES.consumerComplete,
  options: RenderOptions = {},
) {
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

  it('ROC-32: 연결 실패는 다시 시도 문구를 보이고, 다시 시도하면 다시 부른다', async () => {
    let shouldFail = true;
    server = mockApi(() => {
      if (!shouldFail) return DETAIL;
      shouldFail = false;
      return 'network-error';
    });

    renderDetail(TEST_AUTH_STATES.operator);

    expect(await screen.findByText(RETRY_LATER_MESSAGE)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));

    expect(await findProductHeading()).toBeInTheDocument();
    expect(server.calls.map((call) => call.url)).toEqual([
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

    renderDetail(TEST_AUTH_STATES.consumerComplete, { isStrictMode: true });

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
