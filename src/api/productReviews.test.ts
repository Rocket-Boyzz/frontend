import { afterEach, describe, expect, it } from 'vitest';
import { errorBody, mockApi } from '../test/mockApi';
import { ApiError, CLIENT_ERROR_CODES } from './apiError';
import {
  approveProductReview,
  getProductReview,
  getProductReviewCounts,
  getProductReviews,
  isProductReviewId,
  rejectProductReview,
} from './productReviews';

const REVIEW_ID = '7a1d0c10-0000-4000-8000-000000000001';

const LIST_ITEM = {
  id: REVIEW_ID,
  company: { id: '1f0e8c52-0000-4000-8000-000000000001', name: '가온식품' },
  productName: '매콤 닭가슴살 컵밥',
  status: 'pending',
  submittedAt: '2026-10-27T01:00:00Z',
};

/** backend develop ReviewDetailResponse 모양(ADR-033 반영: keyFeatures·totalAmount·amountUnit, companyDescription 없음). */
const DETAIL = {
  id: REVIEW_ID,
  status: 'pending',
  submittedAt: '2026-10-27T01:00:00Z',
  reviewedAt: null,
  reason: null,
  company: { id: '1f0e8c52-0000-4000-8000-000000000001', name: '가온식품' },
  productDraftId: '5c2b0a10-0000-4000-8000-000000000001',
  revision: {
    id: '9e3f0b10-0000-4000-8000-000000000001',
    revisionNo: 1,
    name: '매콤 닭가슴살 컵밥',
    categoryId: 201,
    price: 3900,
    totalAmount: 250,
    amountUnit: 'g',
    unitLabel: '250g · 1개',
    keyFeatures: '간편 조리',
    keywords: ['닭가슴살', '컵밥'],
    description: '바쁜 하루에도 간편하게 즐기는 한 끼.',
    mainProductImageId: '3b8c0d10-0000-4000-8000-000000000001',
    createdAt: '2026-10-27T00:50:00Z',
  },
  mainProductImage: {
    id: '3b8c0d10-0000-4000-8000-000000000001',
    mimeType: 'image/jpeg',
    byteSize: 1_887_437,
    url: 'https://cdn.test/media/3b8c0d10.jpg',
  },
  latestProductCheck: {
    result: 'fail',
    hits: [{ text: '비비고', field: 'description', start: 0, end: 3 }],
    checkedAt: '2026-10-27T00:55:00Z',
  },
  history: [
    {
      id: '7a1d0c10-0000-4000-8000-000000000000',
      status: 'rejected',
      reason: '로고를 빼 주세요.',
      submittedAt: '2026-10-25T01:00:00Z',
      reviewedAt: '2026-10-25T03:00:00Z',
    },
  ],
};

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
});

describe('ROC-51 진열 요청 목록 API', () => {
  it('ROC-51: 전체 상태 첫 페이지는 조건 없이(size 없이) GET /operator/product-reviews 로 부른다', async () => {
    server = mockApi(() => ({ status: 200, data: { items: [LIST_ITEM], nextCursor: 'c1' } }));

    const page = await getProductReviews();

    expect(server.calls[0]).toMatchObject({ method: 'GET', url: '/operator/product-reviews' });
    expect(page).toEqual({ items: [LIST_ITEM], nextCursor: 'c1' });
  });

  it('ROC-51: 상태와 cursor는 있을 때만 쿼리로 보내고, nextCursor가 null이면 다음 페이지가 없다', async () => {
    server = mockApi(() => ({ status: 200, data: { items: [], nextCursor: null } }));

    const page = await getProductReviews({ status: 'rejected', cursor: 'c1' });

    expect(server.calls[0].url).toBe('/operator/product-reviews?status=rejected&cursor=c1');
    expect(page).toEqual({ items: [], nextCursor: null });
  });

  it('ROC-51: 항목 상태가 pending·approved·rejected가 아니면 UNEXPECTED_RESPONSE로 실패한다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { items: [{ ...LIST_ITEM, status: 'draft' }], nextCursor: null },
    }));

    await expect(getProductReviews()).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
    });
  });
});

describe('ROC-51 상태별 건수 API', () => {
  it('ROC-51: GET /operator/product-reviews/counts 의 세 상태 건수를 돌려준다', async () => {
    server = mockApi(() => ({ status: 200, data: { pending: 3, approved: 0, rejected: 1 } }));

    await expect(getProductReviewCounts()).resolves.toEqual({
      pending: 3,
      approved: 0,
      rejected: 1,
    });
    expect(server.calls[0]).toMatchObject({
      method: 'GET',
      url: '/operator/product-reviews/counts',
    });
  });

  it('ROC-51: 건수가 정수가 아니면 UNEXPECTED_RESPONSE로 실패한다', async () => {
    server = mockApi(() => ({ status: 200, data: { pending: 3, approved: null, rejected: 1 } }));

    await expect(getProductReviewCounts()).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
    });
  });
});

describe('ROC-51 진열 요청 상세 API', () => {
  it('ROC-51: GET /operator/product-reviews/{id} 응답을 화면 모양으로 옮긴다', async () => {
    server = mockApi(() => ({ status: 200, data: DETAIL }));

    const detail = await getProductReview(REVIEW_ID);

    expect(server.calls[0]).toMatchObject({
      method: 'GET',
      url: `/operator/product-reviews/${REVIEW_ID}`,
    });
    expect(detail).toEqual(DETAIL);
  });

  it('ROC-51: V8 전 수정본(전체 중량 없음)·분류 없음·검사 기록 없음도 받는다', async () => {
    const legacy = {
      ...DETAIL,
      revision: { ...DETAIL.revision, categoryId: null, totalAmount: null, amountUnit: null },
      latestProductCheck: null,
    };
    server = mockApi(() => ({ status: 200, data: legacy }));

    await expect(getProductReview(REVIEW_ID)).resolves.toEqual(legacy);
  });

  it('ROC-51: 수정본에 keyFeatures가 없으면 UNEXPECTED_RESPONSE로 실패한다', async () => {
    const revision: Record<string, unknown> = { ...DETAIL.revision };
    delete revision.keyFeatures;
    server = mockApi(() => ({ status: 200, data: { ...DETAIL, revision } }));

    await expect(getProductReview(REVIEW_ID)).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
    });
  });

  it('ROC-51: 없는 요청은 404 NOT_FOUND를 ApiError로 던진다', async () => {
    server = mockApi(() => ({
      status: 404,
      data: errorBody('NOT_FOUND', '요청한 대상을 찾을 수 없습니다.'),
    }));

    const error = await getProductReview(REVIEW_ID).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 404, code: 'NOT_FOUND' });
  });

  it('ROC-51: 요청 id가 uuid 형식인지 확인한다', () => {
    expect(isProductReviewId(REVIEW_ID)).toBe(true);
    expect(isProductReviewId('unknown')).toBe(false);
  });
});

describe('ROC-51 승인·반려 API', () => {
  it('ROC-51: 승인은 본문 없이 POST …/{id}/approve 로 보내고 Idempotency-Key를 붙이지 않는다', async () => {
    const approved = {
      productReviewId: REVIEW_ID,
      status: 'approved',
      productDraftStatus: 'approved',
      productId: '0c9d8e70-0000-4000-8000-000000000001',
      listedAt: '2026-10-27T02:00:00Z',
    };
    server = mockApi(() => ({ status: 200, data: approved }));

    await expect(approveProductReview(REVIEW_ID)).resolves.toEqual(approved);
    expect(server.calls[0]).toMatchObject({
      method: 'POST',
      url: `/operator/product-reviews/${REVIEW_ID}/approve`,
      body: undefined,
    });
    expect(server.calls[0].headers.has('Idempotency-Key')).toBe(false);
  });

  it('ROC-51: 반려는 POST …/{id}/reject 로 사유를 보낸다', async () => {
    const rejected = {
      productReviewId: REVIEW_ID,
      status: 'rejected',
      productDraftStatus: 'rejected',
    };
    server = mockApi(() => ({ status: 200, data: rejected }));

    await expect(rejectProductReview(REVIEW_ID, '효능 표현을 빼 주세요.')).resolves.toEqual(
      rejected,
    );
    expect(server.calls[0]).toMatchObject({
      method: 'POST',
      url: `/operator/product-reviews/${REVIEW_ID}/reject`,
      body: { reason: '효능 표현을 빼 주세요.' },
    });
    expect(server.calls[0].headers.has('Idempotency-Key')).toBe(false);
  });

  it('ROC-51: 이미 처리된 요청은 409 REVIEW_ALREADY_DECIDED를 ApiError로 던진다', async () => {
    server = mockApi(() => ({
      status: 409,
      data: errorBody('REVIEW_ALREADY_DECIDED', '이미 심사가 끝난 진열 요청입니다.'),
    }));

    await expect(approveProductReview(REVIEW_ID)).rejects.toMatchObject({
      status: 409,
      code: 'REVIEW_ALREADY_DECIDED',
    });
  });
});
