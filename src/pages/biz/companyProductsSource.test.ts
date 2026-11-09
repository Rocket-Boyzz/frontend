import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { errorBody, mockApi, type MockApiCall, type MockApiReply } from '../../test/mockApi';
import {
  apiCompanyProductsSource,
  loadCompanyProductRows,
  REVIEW_DETAIL_CONCURRENCY,
} from './companyProductsSource';

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
  vi.restoreAllMocks();
});

function draftItem(id: string, status: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    entryPath: 'direct',
    status,
    name: `상품 ${id}`,
    price: 3000,
    productId: null,
    updatedAt: '2026-10-27T01:00:00Z',
    ...overrides,
  };
}

function productItem(id: string, draftId: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    name: `상품 ${draftId}`,
    price: 3000,
    status: 'listed',
    listedAt: '2026-10-24T01:00:00Z',
    hiddenAt: null,
    productDraftId: draftId,
    categoryPath: '가공식품 > 과자/떡/베이커리 > 스낵',
    mainImageUrl: null,
    ...overrides,
  };
}

function detailOf(id: string, status: string, reviews: unknown[]) {
  return {
    id,
    entryPath: 'direct',
    status,
    productId: null,
    latestRevision: null,
    latestProductCheck: null,
    reviews,
    updatedAt: '2026-10-27T01:00:00Z',
  };
}

interface FakeServer {
  drafts: unknown[];
  products?: unknown[];
  details?: Record<string, MockApiReply>;
  draftPages?: Record<string, { items: unknown[]; nextCursor: string | null }>;
}

function isDetailCall(call: MockApiCall) {
  return /^\/product-drafts\/.+/.test(call.url);
}

function serve({ drafts, products = [], details = {}, draftPages }: FakeServer) {
  return mockApi((call: MockApiCall): MockApiReply => {
    const url = new URL(call.url, 'http://localhost');
    if (url.pathname === '/product-drafts') {
      const cursor = url.searchParams.get('cursor');
      if (draftPages) return { status: 200, data: draftPages[cursor ?? ''] };
      return { status: 200, data: { items: drafts, nextCursor: null } };
    }
    if (url.pathname === '/company/products') {
      return { status: 200, data: { items: products, nextCursor: null } };
    }
    const id = decodeURIComponent(url.pathname.replace('/product-drafts/', ''));
    return details[id] ?? { status: 404, data: errorBody('DRAFT_NOT_FOUND', '없음') };
  });
}

const REJECTED_REVIEW = {
  id: 'r1',
  status: 'rejected',
  reason: '소개문에 실제 상표명이 포함돼 있어요.',
  submittedAt: '2026-10-26T01:00:00Z',
  reviewedAt: '2026-10-26T05:00:00Z',
};
const PENDING_REVIEW = {
  id: 'r2',
  status: 'pending',
  reason: null,
  submittedAt: '2026-10-28T02:00:00Z',
  reviewedAt: null,
};

describe('ROC-48 기업 상품 관리 목록 불러오기', () => {
  it('등록 건 목록과 자사 상품 목록을 등록 건 id로 이어 한 줄씩 만든다', async () => {
    server = serve({
      drafts: [
        draftItem('d-listed', 'approved', { productId: 'p-1' }),
        draftItem('d-draft', 'draft', { name: null, price: null }),
      ],
      products: [productItem('p-1', 'd-listed')],
    });

    const rows = await loadCompanyProductRows();

    expect(rows.map((row) => row.draftId)).toEqual(['d-listed', 'd-draft']);
    expect(rows[0]).toMatchObject({
      status: 'approved',
      display: 'listed',
      productId: 'p-1',
      categoryPath: '가공식품 > 과자/떡/베이커리 > 스낵',
    });
    expect(rows[1]).toMatchObject({ status: 'draft', name: '이름 없는 상품', requestedAt: null });
  });

  it('반려·승인 대기 등록 건만 상세를 불러 요청일과 반려 사유를 채운다', async () => {
    server = serve({
      drafts: [
        draftItem('d-rejected', 'rejected'),
        draftItem('d-pending', 'pending'),
        draftItem('d-approved', 'approved', { productId: 'p-1' }),
        draftItem('d-draft', 'draft'),
      ],
      products: [productItem('p-1', 'd-approved')],
      details: {
        'd-rejected': { status: 200, data: detailOf('d-rejected', 'rejected', [REJECTED_REVIEW]) },
        'd-pending': { status: 200, data: detailOf('d-pending', 'pending', [PENDING_REVIEW]) },
      },
    });

    const rows = await loadCompanyProductRows();

    const detailUrls = server.calls.filter(isDetailCall).map((call) => call.url);
    expect(detailUrls.sort()).toEqual(['/product-drafts/d-pending', '/product-drafts/d-rejected']);
    expect(rows[0]).toMatchObject({
      rejectionReason: '소개문에 실제 상표명이 포함돼 있어요.',
      requestedAt: '2026-10-26T01:00:00Z',
    });
    expect(rows[1]).toMatchObject({ rejectionReason: null, requestedAt: '2026-10-28T02:00:00Z' });
  });

  it('등록 건 목록이 여러 쪽이어도 끝까지 받는다', async () => {
    server = serve({
      drafts: [],
      draftPages: {
        '': { items: [draftItem('d-1', 'draft')], nextCursor: 'c1' },
        c1: { items: [draftItem('d-2', 'draft')], nextCursor: null },
      },
    });

    const rows = await loadCompanyProductRows();

    expect(rows.map((row) => row.draftId)).toEqual(['d-1', 'd-2']);
  });

  it('상세를 한꺼번에 너무 많이 부르지 않는다', async () => {
    const ids = Array.from({ length: 12 }, (_, index) => `d-${index}`);
    let running = 0;
    let maxRunning = 0;
    server = mockApi((call): MockApiReply => {
      const url = new URL(call.url, 'http://localhost');
      if (url.pathname === '/product-drafts') {
        return {
          status: 200,
          data: { items: ids.map((id) => draftItem(id, 'rejected')), nextCursor: null },
        };
      }
      if (url.pathname === '/company/products') {
        return { status: 200, data: { items: [], nextCursor: null } };
      }
      // 응답이 올 때까지(delayMs) 이 호출이 진행 중인 것으로 센다.
      running += 1;
      maxRunning = Math.max(maxRunning, running);
      setTimeout(() => {
        running -= 1;
      }, 5);
      const id = url.pathname.replace('/product-drafts/', '');
      return { status: 200, delayMs: 5, data: detailOf(id, 'rejected', [REJECTED_REVIEW]) };
    });

    const rows = await loadCompanyProductRows();

    expect(rows).toHaveLength(12);
    expect(maxRunning).toBeLessThanOrEqual(REVIEW_DETAIL_CONCURRENCY);
  });

  it('상세 한 건을 못 받아도 목록은 보인다(사유·요청일은 비고 수정 시각으로 대신한다)', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    server = serve({
      drafts: [draftItem('d-1', 'rejected'), draftItem('d-2', 'rejected')],
      details: {
        'd-1': { status: 500, data: errorBody('INTERNAL_ERROR', '서버 오류') },
        'd-2': { status: 200, data: detailOf('d-2', 'rejected', [REJECTED_REVIEW]) },
      },
    });

    const rows = await loadCompanyProductRows();

    expect(rows[0]).toMatchObject({ rejectionReason: null, requestedAt: '2026-10-27T01:00:00Z' });
    expect(rows[1].rejectionReason).toBe('소개문에 실제 상표명이 포함돼 있어요.');
  });

  it('등록 건 목록이나 자사 상품 목록을 받지 못하면 실패한다(일부만 보이지 않는다)', async () => {
    server = mockApi((call): MockApiReply =>
      call.url.startsWith('/company/products')
        ? { status: 403, data: errorBody('ACCOUNT_SUSPENDED', '정지된 계정입니다.') }
        : { status: 200, data: { items: [], nextCursor: null } },
    );

    await expect(loadCompanyProductRows()).rejects.toMatchObject({
      status: 403,
      code: 'ACCOUNT_SUSPENDED',
    });
  });

  it('요청을 취소하면 상세를 더 부르지 않고 취소로 끝난다', async () => {
    const controller = new AbortController();
    server = mockApi((call): MockApiReply => {
      const url = new URL(call.url, 'http://localhost');
      if (url.pathname === '/product-drafts') {
        // 목록을 받은 직후 화면을 떠난다.
        queueMicrotask(() => controller.abort());
        return {
          status: 200,
          data: {
            items: Array.from({ length: 10 }, (_, i) => draftItem(`d-${i}`, 'rejected')),
            nextCursor: null,
          },
        };
      }
      if (url.pathname === '/company/products') {
        return { status: 200, data: { items: [], nextCursor: null } };
      }
      return { status: 200, data: detailOf('x', 'rejected', [REJECTED_REVIEW]) };
    });

    await expect(loadCompanyProductRows(controller.signal)).rejects.toBeDefined();

    expect(server.calls.filter(isDetailCall).length).toBeLessThan(10);
  });
});

describe('ROC-48 진열 중단(내리기)', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('PATCH /company/products/{id}로 { status: "hidden" }을 보내고 성공이면 hidden이다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: {
        id: 'p-1',
        name: '상품',
        price: 3000,
        status: 'hidden',
        listedAt: '2026-10-24T01:00:00Z',
        productDraftId: 'd-1',
      },
    }));

    const outcome = await apiCompanyProductsSource.hide('p-1');

    expect(outcome).toEqual({ status: 'hidden' });
    expect(server.calls[0]).toMatchObject({
      method: 'PATCH',
      url: '/company/products/p-1',
      body: { status: 'hidden' },
    });
  });

  it('서버가 거부하면 코드별 안내와 requestId를 담아 failed로 돌려준다', async () => {
    server = mockApi(() => ({
      status: 404,
      data: errorBody('PRODUCT_NOT_FOUND', '상품을 찾을 수 없습니다.'),
    }));

    const outcome = await apiCompanyProductsSource.hide('p-1');

    expect(outcome).toEqual({
      status: 'failed',
      error: {
        message: '상품을 찾을 수 없습니다. 목록을 새로 불러온 뒤 다시 확인해 주세요.',
        requestId: 'req_test',
      },
    });
  });

  it('연결 실패는 다시 시도 문구로 돌려준다', async () => {
    server = mockApi(() => 'network-error');

    const outcome = await apiCompanyProductsSource.hide('p-1');

    expect(outcome).toMatchObject({
      status: 'failed',
      error: { message: expect.stringContaining('다시 시도') },
    });
  });
});
