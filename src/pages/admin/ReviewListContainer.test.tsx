import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createStaticAuthSource } from '../../auth/staticAuthSource';
import { errorBody, mockApi, type MockApiCall, type MockApiReply } from '../../test/mockApi';
import { renderWithRouteSource, TEST_AUTH_STATES } from '../../test/renderWithRoute';

const operator = createStaticAuthSource(TEST_AUTH_STATES.operator);
const COMPANY = { id: '1f0e8c52-0000-4000-8000-000000000001', name: '가온식품' };

function listItem(index: number, status: 'pending' | 'approved' | 'rejected' = 'pending') {
  return {
    id: `7a1d0c10-0000-4000-8000-00000000000${index}`,
    company: COMPANY,
    productName: `상품 ${index}`,
    status,
    submittedAt: `2026-10-2${index}T01:00:00Z`,
  };
}

const LOAD_MORE_FAILED_MESSAGE = '요청을 더 불러오지 못했어요. 다시 눌러 주세요.';
const APPROVED_TOAST = '‘상품 1’ 진열을 승인했어요 · 장보기에 바로 보여요';
const COUNTS = { pending: 2, approved: 0, rejected: 1 };

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
});

/** 목록·건수 요청에 답하는 가짜 서버. list는 요청마다 응답을 고른다. */
function serve(
  list: (call: MockApiCall) => MockApiReply,
  counts: MockApiReply = { status: 200, data: COUNTS },
) {
  server = mockApi((call) => {
    if (call.url === '/operator/product-reviews/counts') return counts;
    if (call.url.startsWith('/operator/product-reviews')) return list(call);
    return { status: 404, data: errorBody('NOT_FOUND', '없음') };
  });
  return server;
}

function listCalls() {
  return (server?.calls ?? []).filter(
    (call) => call.url.startsWith('/operator/product-reviews') && !call.url.endsWith('/counts'),
  );
}

describe('ROC-51 진열 요청 목록 연동', () => {
  it('ROC-51: 첫 화면은 전체 상태 목록과 상태별 건수를 API로 불러온다', async () => {
    serve(() => ({
      status: 200,
      data: { items: [listItem(2), listItem(1, 'rejected')], nextCursor: null },
    }));
    renderWithRouteSource('/admin', operator);

    const table = await screen.findByRole('table');
    expect(within(table).getAllByRole('row')).toHaveLength(3);
    expect(listCalls()[0].url).toBe('/operator/product-reviews');

    const counts = await screen.findByRole('list', { name: '상태별 건수' });
    expect(within(counts).getByText('승인 대기').nextSibling).toHaveTextContent('2');
    expect(within(counts).getByText('반려').nextSibling).toHaveTextContent('1');
  });

  it('ROC-51: 상태 필터를 바꾸면 status 조건으로 다시 조회한다', async () => {
    serve((call) =>
      call.url.includes('status=rejected')
        ? { status: 200, data: { items: [listItem(1, 'rejected')], nextCursor: null } }
        : {
            status: 200,
            data: { items: [listItem(2), listItem(1, 'rejected')], nextCursor: null },
          },
    );
    renderWithRouteSource('/admin', operator);
    await screen.findByRole('table');

    fireEvent.change(screen.getByLabelText('상태'), { target: { value: 'rejected' } });

    expect(await screen.findByRole('link', { name: '상품 1 보기' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '상품 2 검토' })).not.toBeInTheDocument();
    expect(listCalls().at(-1)?.url).toBe('/operator/product-reviews?status=rejected');
  });

  it('ROC-51: 다음 페이지가 있으면 요청 더 보기로 cursor를 보내 이어 붙인다', async () => {
    serve((call) =>
      call.url.includes('cursor=c1')
        ? { status: 200, data: { items: [listItem(1)], nextCursor: null } }
        : { status: 200, data: { items: [listItem(2)], nextCursor: 'c1' } },
    );
    renderWithRouteSource('/admin', operator);
    await screen.findByRole('link', { name: '상품 2 검토' });

    fireEvent.click(screen.getByRole('button', { name: '요청 더 보기' }));

    expect(await screen.findByRole('link', { name: '상품 1 검토' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '상품 2 검토' })).toBeInTheDocument();
    expect(listCalls().at(-1)?.url).toBe('/operator/product-reviews?cursor=c1');
    expect(screen.queryByRole('button', { name: '요청 더 보기' })).not.toBeInTheDocument();
  });

  it('ROC-51: 요청 더 보기가 실패하면 Toast로 알리고, 버튼은 그대로 두어 다시 누르면 다시 요청한다', async () => {
    let cursorAttempts = 0;
    serve((call) => {
      if (!call.url.includes('cursor=c1')) {
        return { status: 200, data: { items: [listItem(2)], nextCursor: 'c1' } };
      }
      cursorAttempts += 1;
      return cursorAttempts === 1
        ? 'network-error'
        : { status: 200, data: { items: [listItem(1)], nextCursor: null } };
    });
    renderWithRouteSource('/admin', operator);
    await screen.findByRole('link', { name: '상품 2 검토' });

    fireEvent.click(screen.getByRole('button', { name: '요청 더 보기' }));

    expect(await screen.findByText(LOAD_MORE_FAILED_MESSAGE)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '상품 2 검토' })).toBeInTheDocument();
    const retryButton = screen.getByRole('button', { name: '요청 더 보기' });
    expect(retryButton).toBeEnabled();

    fireEvent.click(retryButton);

    expect(await screen.findByRole('link', { name: '상품 1 검토' })).toBeInTheDocument();
    expect(listCalls().filter((call) => call.url.includes('cursor=c1'))).toHaveLength(2);
  });

  it('ROC-51: 승인 알림이 떠 있을 때 요청 더 보기가 실패하면 알림 자리에는 최근 것(실패 안내)만 보인다', async () => {
    serve((call) =>
      call.url.includes('cursor=c1')
        ? 'network-error'
        : { status: 200, data: { items: [listItem(2)], nextCursor: 'c1' } },
    );
    renderWithRouteSource('/admin', operator, {
      locationState: { toast: APPROVED_TOAST },
    });
    expect(await screen.findByText(APPROVED_TOAST)).toBeInTheDocument();
    await screen.findByRole('link', { name: '상품 2 검토' });

    fireEvent.click(screen.getByRole('button', { name: '요청 더 보기' }));

    expect(await screen.findByText(LOAD_MORE_FAILED_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByText(APPROVED_TOAST)).not.toBeInTheDocument();
  });

  it('ROC-51: 요청이 하나도 없으면 빈 상태를, 필터 결과가 없으면 필터 초기화를 보인다', async () => {
    serve(() => ({ status: 200, data: { items: [], nextCursor: null } }));
    renderWithRouteSource('/admin', operator);

    expect(await screen.findByText('검토할 진열 요청이 없어요.')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('상태'), { target: { value: 'approved' } });
    expect(await screen.findByText('조건에 맞는 요청이 없어요.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '필터 초기화' }));
    expect(await screen.findByText('검토할 진열 요청이 없어요.')).toBeInTheDocument();
    expect(screen.getByLabelText('상태')).toHaveValue('all');
  });

  it('ROC-51: 목록 조회가 실패하면 오류와 다시 시도를 보이고, 다시 시도하면 다시 조회한다', async () => {
    let attempt = 0;
    serve(() => {
      attempt += 1;
      return attempt === 1
        ? { status: 403, data: errorBody('FORBIDDEN', '접근 권한이 없습니다.') }
        : { status: 200, data: { items: [listItem(1)], nextCursor: null } };
    });
    renderWithRouteSource('/admin', operator);

    expect(await screen.findByText('접근 권한이 없습니다.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));

    expect(await screen.findByRole('link', { name: '상품 1 검토' })).toBeInTheDocument();
  });

  it('ROC-51: 건수 조회가 실패해도 목록은 보인다(건수 카드만 뺀다)', async () => {
    serve(
      () => ({ status: 200, data: { items: [listItem(1)], nextCursor: null } }),
      'network-error',
    );
    renderWithRouteSource('/admin', operator);

    expect(await screen.findByRole('link', { name: '상품 1 검토' })).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: '상태별 건수' })).not.toBeInTheDocument();
  });
});
