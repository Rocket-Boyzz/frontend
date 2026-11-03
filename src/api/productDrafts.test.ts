import { afterEach, describe, expect, it } from 'vitest';
import { errorBody, mockApi } from '../test/mockApi';
import { CLIENT_ERROR_CODES } from './apiError';
import { createProductDraft, saveProductRevision } from './productDrafts';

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
