import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RETRY_LATER_MESSAGE } from '../../api/apiError';
import { errorBody, mockApi, type MockApiCall, type MockApiReply } from '../../test/mockApi';
import { createStaticAuthSource } from '../../auth/staticAuthSource';
import {
  createTestQueryClient,
  renderWithRoute,
  renderWithRouteSource,
  TEST_AUTH_STATES,
} from '../../test/renderWithRoute';

function item(id: string, name: string) {
  return {
    id,
    productType: 'existing',
    categoryId: 1,
    name,
    price: 4500,
    unitLabel: '130g×4',
    imageUrl: '',
  };
}

const FIRST_PAGE: MockApiReply = {
  status: 200,
  data: {
    items: [item('p-1', '불맛 마라 비빔면'), item('p-2', '콜라향 제로 탄산수')],
    nextCursor: 'c-2',
  },
};
const SECOND_PAGE: MockApiReply = {
  status: 200,
  data: { items: [item('p-3', '버터풍미 오징어채')], nextCursor: null },
};

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
  vi.restoreAllMocks();
});

function describeCalls(calls: MockApiCall[]) {
  return calls.map((call) => `${call.method} ${call.url}`);
}

function renderShop() {
  return renderWithRoute('/shop', TEST_AUTH_STATES.consumerComplete);
}

describe('ShopContainer(SCR-006) 목록 조회 연동 (ROC-32)', () => {
  it('ROC-32: /shop 에 들어가면 GET /products 를 부르고, 불러오는 동안 자리표시를 보인 뒤 상품 카드를 그린다', async () => {
    server = mockApi(() => FIRST_PAGE);

    renderShop();

    expect(screen.getByText('상품 목록을 불러오는 중')).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: /불맛 마라 비빔면/ })).toHaveAttribute(
      'href',
      '/shop/products/p-1',
    );
    expect(screen.getByRole('link', { name: /콜라향 제로 탄산수/ })).toBeInTheDocument();
    expect(describeCalls(server.calls)).toEqual(['GET /products']);
    // 전체 상품 수는 목록 API에 없어 보여 주지 않는다.
    expect(screen.queryByText(/^상품 \d+개$/)).not.toBeInTheDocument();
  });

  it('ROC-32: 진열된 상품이 없으면 빈 결과 안내를 보인다', async () => {
    server = mockApi(() => ({ status: 200, data: { items: [], nextCursor: null } }));

    renderShop();

    expect(await screen.findByText('아직 진열된 상품이 없어요')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '상품 더 보기' })).not.toBeInTheDocument();
  });

  it('ROC-32: 다음 페이지가 있으면 "상품 더 보기"가 cursor로 다음 페이지를 불러와 목록 끝에 붙인다', async () => {
    server = mockApi((call) => (call.url.includes('cursor=c-2') ? SECOND_PAGE : FIRST_PAGE));

    renderShop();

    fireEvent.click(await screen.findByRole('button', { name: '상품 더 보기' }));

    expect(await screen.findByRole('link', { name: /버터풍미 오징어채/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /불맛 마라 비빔면/ })).toBeInTheDocument();
    expect(describeCalls(server.calls)).toEqual(['GET /products', 'GET /products?cursor=c-2']);
    // 마지막 페이지(nextCursor null)에서는 더 보기 버튼이 없다.
    expect(screen.queryByRole('button', { name: '상품 더 보기' })).not.toBeInTheDocument();
  });

  it('ROC-32: 다음 페이지를 불러오는 동안 "상품을 더 불러오는 중"을 알린다', async () => {
    server = mockApi((call) =>
      call.url.includes('cursor=c-2') ? { ...SECOND_PAGE, delayMs: 50 } : FIRST_PAGE,
    );

    renderShop();
    fireEvent.click(await screen.findByRole('button', { name: '상품 더 보기' }));

    expect(await screen.findByText('상품을 더 불러오는 중')).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: /버터풍미 오징어채/ })).toBeInTheDocument();
  });

  it('ROC-32: 서버 업무 오류(4xx)는 서버 문구와 요청 ID를 보이고, 다시 시도하면 다시 부른다', async () => {
    let shouldFail = true;
    server = mockApi(() => {
      if (!shouldFail) return FIRST_PAGE;
      shouldFail = false;
      return { status: 400, data: errorBody('INVALID_INPUT', '조회 조건이 잘못됐어요.') };
    });

    renderShop();

    expect(await screen.findByText('조회 조건이 잘못됐어요.')).toBeInTheDocument();
    expect(screen.getByText(/req_test/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));

    expect(await screen.findByRole('link', { name: /불맛 마라 비빔면/ })).toBeInTheDocument();
    expect(describeCalls(server.calls)).toEqual(['GET /products', 'GET /products']);
  });

  it('ROC-32: 연결 실패·서버 오류는 다시 시도 문구로 통일한다', async () => {
    server = mockApi(() => 'network-error');

    renderShop();

    expect(await screen.findByText(RETRY_LATER_MESSAGE)).toBeInTheDocument();
    await waitFor(() => expect(server?.calls).toHaveLength(1));
  });
});

describe('ShopContainer 받은 목록 유지 (ROC-32 검토)', () => {
  it('ROC-32: 더 보기가 실패해도 받은 목록을 그대로 두고, 더 보기 버튼을 다시 눌러 다시 불러온다', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    let shouldFailNext = true;
    server = mockApi((call) => {
      if (!call.url.includes('cursor=c-2')) return FIRST_PAGE;
      if (shouldFailNext) {
        shouldFailNext = false;
        return 'network-error';
      }
      return SECOND_PAGE;
    });

    renderShop();
    fireEvent.click(await screen.findByRole('button', { name: '상품 더 보기' }));

    await waitFor(() => expect(warn).toHaveBeenCalledTimes(1));
    expect(screen.getByRole('link', { name: /불맛 마라 비빔면/ })).toBeInTheDocument();
    expect(screen.queryByText(RETRY_LATER_MESSAGE)).not.toBeInTheDocument();

    fireEvent.click(await screen.findByRole('button', { name: '상품 더 보기' }));

    expect(await screen.findByRole('link', { name: /버터풍미 오징어채/ })).toBeInTheDocument();
    expect(describeCalls(server.calls)).toEqual([
      'GET /products',
      'GET /products?cursor=c-2',
      'GET /products?cursor=c-2',
    ]);
  });

  it('ROC-32: 목록을 받은 뒤 다시 조회가 실패해도 오류 화면으로 바꾸지 않는다', async () => {
    const queryClient = createTestQueryClient();
    let shouldFail = false;
    server = mockApi(() => (shouldFail ? 'network-error' : FIRST_PAGE));

    renderWithRouteSource('/shop', createStaticAuthSource(TEST_AUTH_STATES.consumerComplete), {
      queryClient,
    });
    await screen.findByRole('link', { name: /불맛 마라 비빔면/ });

    shouldFail = true;
    await act(() => queryClient.refetchQueries());
    // 조회 결과 알림은 묶어서 늦게 반영되므로, 화면이 다시 그려질 시간을 둔다.
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));

    expect(screen.getByRole('link', { name: /불맛 마라 비빔면/ })).toBeInTheDocument();
    expect(screen.queryByText(RETRY_LATER_MESSAGE)).not.toBeInTheDocument();
  });
});
