import { afterEach, describe, expect, it } from 'vitest';
import { errorBody, mockApi } from '../test/mockApi';
import { CLIENT_ERROR_CODES } from './apiError';
import { IDEMPOTENCY_KEY_HEADER } from './idempotency';
import {
  createProductDraft,
  getAllProductDrafts,
  getProductDraft,
  getProductDraftsPage,
  PRODUCT_DRAFT_PAGE_SIZE,
  saveProductRevision,
  submitProductDraft,
} from './productDrafts';

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
});

const DRAFT_ID = '5f6d3e1a-8b2c-4d7e-9a10-3c4b5d6e7f80';

const REVISION = {
  name: '버터풍미 오징어채',
  categoryId: 101,
  price: 4900,
  totalAmount: 600.5,
  unitLabel: '200g · 1개',
  keyFeatures: '버터 풍미',
  keywords: ['오징어채'],
  description: '고소한 오징어채.',
  mainProductImageId: '6f1c2a10-0000-4000-8000-000000000001',
};

describe('상품 등록 건 API (ROC-44)', () => {
  it('ROC-44: POST /product-drafts 로 entryPath만 보내 등록 건 id를 받는다', async () => {
    server = mockApi(() => ({
      status: 201,
      data: {
        id: DRAFT_ID,
        entryPath: 'analysis',
        status: 'draft',
        latestProductRevisionId: null,
        productId: null,
        createdAt: '2026-11-03T01:00:00Z',
      },
    }));

    const draft = await createProductDraft('analysis');

    expect(server.calls[0]).toMatchObject({
      method: 'POST',
      url: '/product-drafts',
      body: { entryPath: 'analysis' },
    });
    // 등록 건 생성·수정본 저장에는 Idempotency-Key가 필요 없다(진열 요청만).
    expect(server.calls[0].headers.has('Idempotency-Key')).toBe(false);
    expect(draft).toEqual({ id: DRAFT_ID });
  });

  it('ROC-44: 응답에 id가 없으면 UNEXPECTED_RESPONSE로 실패한다', async () => {
    server = mockApi(() => ({ status: 201, data: { entryPath: 'direct' } }));

    await expect(createProductDraft('direct')).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
      status: 201,
    });
  });

  it('ROC-44: POST /product-drafts/{id}/revisions 로 수정본 필드만 보낸다(companyDescription·amountUnit 없음)', async () => {
    server = mockApi(() => ({
      status: 201,
      data: {
        id: 'rev-1',
        revisionNo: 2,
        productCheck: { result: 'pass', hits: [], checkedAt: '2026-11-03T01:00:01Z' },
        createdAt: '2026-11-03T01:00:01Z',
      },
    }));

    const saved = await saveProductRevision(DRAFT_ID, REVISION);

    expect(server.calls[0]).toMatchObject({
      method: 'POST',
      url: `/product-drafts/${DRAFT_ID}/revisions`,
      body: REVISION,
    });
    expect(server.calls[0].headers.has('Idempotency-Key')).toBe(false);
    // totalAmount는 JSON 숫자로 나간다(문자열 아님).
    expect(typeof (server.calls[0].body as { totalAmount: unknown }).totalAmount).toBe('number');
    expect(saved).toEqual({
      id: 'rev-1',
      revisionNo: 2,
      productCheck: { result: 'pass', hits: [], checkedAt: '2026-11-03T01:00:01Z' },
      createdAt: '2026-11-03T01:00:01Z',
    });
  });

  it('ROC-44: 금지어가 있어도 저장은 201이고 hits를 그대로 받는다', async () => {
    const productCheck = {
      result: 'fail',
      hits: [
        { text: '비비고', field: 'description', start: 0, end: 3 },
        { text: '백설', field: 'keywords[1]', start: 0, end: 2 },
      ],
      checkedAt: '2026-11-03T01:00:01Z',
    };
    server = mockApi(() => ({
      status: 201,
      data: { id: 'rev-2', revisionNo: 1, productCheck, createdAt: '2026-11-03T01:00:01Z' },
    }));

    const saved = await saveProductRevision(DRAFT_ID, REVISION);

    expect(saved.productCheck).toEqual(productCheck);
  });

  it('ROC-44: productCheck가 null이어도(검사 전 서버) 저장 결과로 받는다', async () => {
    server = mockApi(() => ({
      status: 201,
      data: { id: 'rev-3', revisionNo: 1, productCheck: null, createdAt: '2026-11-03T01:00:01Z' },
    }));

    await expect(saveProductRevision(DRAFT_ID, REVISION)).resolves.toMatchObject({
      productCheck: null,
    });
  });

  it('ROC-44: productCheck 모양이 다르면 UNEXPECTED_RESPONSE로 실패한다', async () => {
    server = mockApi(() => ({
      status: 201,
      data: {
        id: 'rev-4',
        revisionNo: 1,
        productCheck: { result: 'maybe', hits: [], checkedAt: 'x' },
        createdAt: 'x',
      },
    }));
    await expect(saveProductRevision(DRAFT_ID, REVISION)).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
    });

    server.restore();
    server = mockApi(() => ({
      status: 201,
      data: {
        id: 'rev-5',
        revisionNo: 1,
        productCheck: {
          result: 'fail',
          hits: [{ text: '비비고', field: 'name', start: '0', end: 3 }],
          checkedAt: 'x',
        },
        createdAt: 'x',
      },
    }));
    await expect(saveProductRevision(DRAFT_ID, REVISION)).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
    });
  });

  it('ROC-44: 입력 오류의 details.fields를 ApiError로 그대로 던진다', async () => {
    server = mockApi(() => ({
      status: 400,
      data: errorBody('INVALID_INPUT', '입력 값을 확인해 주세요.', {
        fields: [
          { field: 'totalAmount', reason: '전체 중량은 0보다 커야 합니다.' },
          { field: 'categoryId', reason: '세부 카테고리를 선택해 주세요.' },
        ],
      }),
    }));

    await expect(saveProductRevision(DRAFT_ID, REVISION)).rejects.toMatchObject({
      status: 400,
      code: 'INVALID_INPUT',
      details: {
        fields: [
          { field: 'totalAmount', reason: '전체 중량은 0보다 커야 합니다.' },
          { field: 'categoryId', reason: '세부 카테고리를 선택해 주세요.' },
        ],
      },
    });
  });
});

describe('진열 요청 API (ROC-49)', () => {
  const SUBMIT_URL = `/product-drafts/${DRAFT_ID}/submit`;
  const KEY = 'submit-3f2b6c1e-0000-4000-8000-000000000001';
  const SUBMITTED = {
    productReviewId: '9a1d2c3b-0000-4000-8000-000000000002',
    productDraftId: DRAFT_ID,
    status: 'pending',
    message: '운영자 승인 후 장보기에 진열됩니다.',
  };

  it('ROC-49: POST /product-drafts/{id}/submit 을 본문 없이 Idempotency-Key 헤더와 함께 보낸다', async () => {
    server = mockApi(() => ({ status: 201, data: SUBMITTED }));

    const submitted = await submitProductDraft(DRAFT_ID, KEY);

    expect(server.calls[0]).toMatchObject({ method: 'POST', url: SUBMIT_URL, body: undefined });
    expect(server.calls[0].headers.get(IDEMPOTENCY_KEY_HEADER)).toBe(KEY);
    expect(submitted).toEqual(SUBMITTED);
  });

  it('ROC-49: 등록 건 id는 경로에 맞게 인코딩한다', async () => {
    server = mockApi(() => ({ status: 201, data: SUBMITTED }));

    await submitProductDraft('a/b', KEY);

    expect(server.calls[0].url).toBe('/product-drafts/a%2Fb/submit');
  });

  it('ROC-49: 응답 형식이 다르면 UNEXPECTED_RESPONSE로 실패한다', async () => {
    server = mockApi(() => ({ status: 201, data: { productDraftId: DRAFT_ID } }));
    await expect(submitProductDraft(DRAFT_ID, KEY)).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
      status: 201,
    });

    server.restore();
    server = mockApi(() => ({ status: 201, data: { ...SUBMITTED, status: 7 } }));
    await expect(submitProductDraft(DRAFT_ID, KEY)).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
    });
  });

  it('ROC-49: 400 CONTENT_CHECK_FAILED 는 details.hits를 그대로 던진다', async () => {
    const hits = [{ text: '비비고', field: 'description', start: 0, end: 3 }];
    server = mockApi(() => ({
      status: 400,
      data: errorBody('CONTENT_CHECK_FAILED', '최신 수정본에 금지어가 남아 있습니다.', { hits }),
    }));

    await expect(submitProductDraft(DRAFT_ID, KEY)).rejects.toMatchObject({
      status: 400,
      code: 'CONTENT_CHECK_FAILED',
      requestId: 'req_test',
      details: { hits },
    });
  });

  it('ROC-49: 409 오류와 연결 실패를 ApiError로 던진다', async () => {
    server = mockApi(() => ({
      status: 409,
      data: errorBody('REVIEW_ALREADY_PENDING', '이미 심사 대기 중인 진열 요청이 있습니다.'),
    }));
    await expect(submitProductDraft(DRAFT_ID, KEY)).rejects.toMatchObject({
      status: 409,
      code: 'REVIEW_ALREADY_PENDING',
    });

    server.restore();
    server = mockApi(() => 'network-error');
    await expect(submitProductDraft(DRAFT_ID, KEY)).rejects.toMatchObject({
      status: null,
      code: CLIENT_ERROR_CODES.network,
    });
  });
});

const LIST_ITEM = {
  id: DRAFT_ID,
  entryPath: 'direct',
  status: 'rejected',
  name: '저당 초코 그래놀라바',
  price: 2500,
  productId: null,
  updatedAt: '2026-10-26T05:00:00Z',
};

function listUrl(call: { url: string }) {
  return new URL(call.url, 'http://localhost');
}

describe('상품 등록 건 목록 조회 (ROC-48)', () => {
  it('ROC-48: GET /product-drafts를 부르고 cursor·size·status가 없으면 쿼리를 붙이지 않는다', async () => {
    server = mockApi(() => ({ status: 200, data: { items: [], nextCursor: null } }));

    const page = await getProductDraftsPage();

    expect(server.calls[0]).toMatchObject({ method: 'GET', url: '/product-drafts' });
    expect(page).toEqual({ items: [], nextCursor: null });
  });

  it('ROC-48: cursor·size·status를 쿼리에 넣는다', async () => {
    server = mockApi(() => ({ status: 200, data: { items: [], nextCursor: null } }));

    await getProductDraftsPage({ cursor: 'abc==', size: 100, status: 'rejected' });

    const params = listUrl(server.calls[0]).searchParams;
    expect(params.get('cursor')).toBe('abc==');
    expect(params.get('size')).toBe('100');
    expect(params.get('status')).toBe('rejected');
  });

  it('ROC-48: 수정본이 없는 건은 name·price가 null이고 승인된 건은 productId가 있다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: {
        items: [
          { ...LIST_ITEM, id: 'd1', status: 'draft', name: null, price: null },
          { ...LIST_ITEM, id: 'd2', status: 'approved', productId: 'p2' },
        ],
        nextCursor: 'next',
      },
    }));

    const page = await getProductDraftsPage();

    expect(page.items[0]).toMatchObject({ id: 'd1', status: 'draft', name: null, price: null });
    expect(page.items[1]).toMatchObject({ id: 'd2', status: 'approved', productId: 'p2' });
    expect(page.nextCursor).toBe('next');
  });

  it('ROC-48: 모양이 다른 항목이 하나라도 있으면 목록 전체를 UNEXPECTED_RESPONSE로 본다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { items: [LIST_ITEM, { ...LIST_ITEM, id: 'd2', status: 'unknown' }], nextCursor: null },
    }));

    await expect(getProductDraftsPage()).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
    });
  });

  it('ROC-48: 403 FORBIDDEN을 서버 코드·문구·requestId와 함께 던진다', async () => {
    server = mockApi(() => ({
      status: 403,
      data: errorBody('FORBIDDEN', '기업만 조회할 수 있습니다.'),
    }));

    await expect(getProductDraftsPage()).rejects.toMatchObject({
      status: 403,
      code: 'FORBIDDEN',
      requestId: 'req_test',
    });
  });
});

describe('상품 등록 건 전체 받기 (ROC-48)', () => {
  it('ROC-48: 한 쪽에 서버가 받는 최대 크기(100)로 요청한다', () => {
    expect(PRODUCT_DRAFT_PAGE_SIZE).toBe(100);
  });

  it('ROC-48: nextCursor가 null이 될 때까지 받은 cursor를 그대로 보내 이어 받고 순서를 지킨다', async () => {
    server = mockApi((call) => {
      const cursor = listUrl(call).searchParams.get('cursor');
      if (!cursor) {
        return { status: 200, data: { items: [{ ...LIST_ITEM, id: 'a' }], nextCursor: 'c1' } };
      }
      return { status: 200, data: { items: [{ ...LIST_ITEM, id: 'b' }], nextCursor: null } };
    });

    const drafts = await getAllProductDrafts();

    expect(drafts.map((draft) => draft.id)).toEqual(['a', 'b']);
    expect(server.calls).toHaveLength(2);
    expect(listUrl(server.calls[0]).searchParams.get('size')).toBe('100');
    expect(listUrl(server.calls[1]).searchParams.get('cursor')).toBe('c1');
  });

  it('ROC-48: 중간 쪽이 실패하면 받아 둔 쪽을 버리고 그 오류로 실패한다', async () => {
    server = mockApi((call) =>
      listUrl(call).searchParams.get('cursor')
        ? { status: 500, data: errorBody('INTERNAL_ERROR', '서버 오류') }
        : { status: 200, data: { items: [LIST_ITEM], nextCursor: 'c1' } },
    );

    await expect(getAllProductDrafts()).rejects.toMatchObject({ status: 500 });
  });

  it('ROC-48: 같은 cursor를 되돌려 주면(끝나지 않는 목록) UNEXPECTED_RESPONSE로 멈춘다', async () => {
    server = mockApi(() => ({ status: 200, data: { items: [LIST_ITEM], nextCursor: 'same' } }));

    await expect(getAllProductDrafts()).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
    });
    expect(server.calls.length).toBeLessThanOrEqual(3);
  });
});

const REVISION_RESPONSE = {
  id: 'd4000000-0000-4000-8000-000000000002',
  revisionNo: 2,
  name: '저당 초코 그래놀라바',
  categoryId: 102,
  price: 2500,
  totalAmount: 40,
  amountUnit: 'g',
  unitLabel: '40g · 1개',
  keyFeatures: '당 줄임',
  keywords: ['그래놀라'],
  description: '당을 줄인 초코 그래놀라바.',
  mainProductImageId: '6f1c2a10-0000-4000-8000-000000000002',
  createdAt: '2026-10-26T00:50:00Z',
};

const DETAIL_RESPONSE = {
  id: DRAFT_ID,
  entryPath: 'analysis',
  status: 'rejected',
  productId: null,
  latestRevision: REVISION_RESPONSE,
  latestProductCheck: { result: 'pass', hits: [], checkedAt: '2026-10-26T00:50:00Z' },
  reviews: [
    {
      id: 'c3000000-0000-4000-8000-000000000002',
      status: 'rejected',
      reason: '소개문에 실제 상표명이 포함돼 있어요.',
      submittedAt: '2026-10-26T01:00:00Z',
      reviewedAt: '2026-10-26T05:00:00Z',
    },
  ],
  updatedAt: '2026-10-26T05:00:00Z',
};

describe('상품 등록 건 상세 조회 (ROC-48)', () => {
  it('ROC-48: GET /product-drafts/{id}로 최신 수정본과 최신 심사(reviews[0])를 받는다', async () => {
    server = mockApi(() => ({ status: 200, data: DETAIL_RESPONSE }));

    const detail = await getProductDraft(DRAFT_ID);

    expect(server.calls[0]).toMatchObject({ method: 'GET', url: `/product-drafts/${DRAFT_ID}` });
    expect(detail.status).toBe('rejected');
    expect(detail.latestRevision).toMatchObject({
      categoryId: 102,
      totalAmount: 40,
      keywords: ['그래놀라'],
      mainProductImageId: '6f1c2a10-0000-4000-8000-000000000002',
    });
    expect(detail.reviews[0]).toEqual({
      id: 'c3000000-0000-4000-8000-000000000002',
      status: 'rejected',
      reason: '소개문에 실제 상표명이 포함돼 있어요.',
      submittedAt: '2026-10-26T01:00:00Z',
      reviewedAt: '2026-10-26T05:00:00Z',
    });
  });

  it('ROC-48: 수정본·심사가 없는 건과 전체 중량이 없는 수정본도 받는다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: {
        ...DETAIL_RESPONSE,
        status: 'draft',
        latestRevision: { ...REVISION_RESPONSE, totalAmount: null, amountUnit: null },
        reviews: [],
      },
    }));

    const detail = await getProductDraft(DRAFT_ID);

    expect(detail.latestRevision).toMatchObject({ totalAmount: null, amountUnit: null });
    expect(detail.reviews).toEqual([]);

    server.restore();
    server = mockApi(() => ({
      status: 200,
      data: { ...DETAIL_RESPONSE, status: 'draft', latestRevision: null, reviews: [] },
    }));
    expect((await getProductDraft(DRAFT_ID)).latestRevision).toBeNull();
  });

  it('ROC-48: id는 경로에 맞게 인코딩한다', async () => {
    server = mockApi(() => ({ status: 200, data: DETAIL_RESPONSE }));

    await getProductDraft('a/b');

    expect(server.calls[0].url).toBe('/product-drafts/a%2Fb');
  });

  it('ROC-48: 응답 모양이 다르면 UNEXPECTED_RESPONSE로 실패한다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { ...DETAIL_RESPONSE, latestRevision: { ...REVISION_RESPONSE, price: '2500' } },
    }));

    await expect(getProductDraft(DRAFT_ID)).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
      status: 200,
    });
  });

  it('ROC-48: 404 DRAFT_NOT_FOUND·403 FORBIDDEN_COMPANY를 서버 코드·문구와 함께 던진다', async () => {
    server = mockApi(() => ({
      status: 404,
      data: errorBody('DRAFT_NOT_FOUND', '등록 건을 찾을 수 없습니다.'),
    }));
    await expect(getProductDraft(DRAFT_ID)).rejects.toMatchObject({
      status: 404,
      code: 'DRAFT_NOT_FOUND',
    });

    server.restore();
    server = mockApi(() => ({
      status: 403,
      data: errorBody('FORBIDDEN_COMPANY', '다른 기업의 등록 건입니다.'),
    }));
    await expect(getProductDraft(DRAFT_ID)).rejects.toMatchObject({
      status: 403,
      code: 'FORBIDDEN_COMPANY',
    });
  });
});
