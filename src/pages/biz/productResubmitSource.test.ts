import { afterEach, describe, expect, it } from 'vitest';
import { IDEMPOTENCY_KEY_HEADER } from '../../api/idempotency';
import { errorBody, mockApi, type MockApiReply } from '../../test/mockApi';
import { MOCK_REJECTED_DRAFT_DETAIL, MOCK_REJECTED_DRAFT_ID } from './companyProductMocks';
import type { ProductDraftInput } from './productCreateTypes';
import { createApiProductResubmitSource } from './productResubmitSource';

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
});

const DRAFT: ProductDraftInput = {
  name: '저당 초코 그래놀라바',
  categoryId: 102,
  price: 2500,
  totalAmount: 40,
  unitLabel: '40g · 1개',
  keyFeatures: '당 줄임',
  keywords: ['그래놀라'],
  description: '당을 줄인 초코 그래놀라바.',
  mainProductImageId: '6f1c2a10-0000-4000-8000-000000000002',
};

const SUBMITTED = {
  productReviewId: '9a1d2c3b-0000-4000-8000-000000000002',
  productDraftId: MOCK_REJECTED_DRAFT_ID,
  status: 'pending',
  message: '운영자 승인 후 장보기에 진열됩니다.',
};

function serve(...replies: MockApiReply[]) {
  let index = 0;
  server = mockApi(() => replies[Math.min(index++, replies.length - 1)]);
  return server;
}

const keysOf = () => server?.calls.map((call) => call.headers.get(IDEMPOTENCY_KEY_HEADER)) ?? [];

describe('ROC-48 반려 상품 재요청 데이터 출처', () => {
  it('loadDetail은 GET /product-drafts/{id}의 상세를 돌려준다', async () => {
    serve({ status: 200, data: MOCK_REJECTED_DRAFT_DETAIL });

    const detail = await createApiProductResubmitSource().loadDetail(MOCK_REJECTED_DRAFT_ID);

    expect(server?.calls[0]).toMatchObject({
      method: 'GET',
      url: `/product-drafts/${MOCK_REJECTED_DRAFT_ID}`,
    });
    expect(detail).toMatchObject({ id: MOCK_REJECTED_DRAFT_ID, status: 'rejected' });
  });

  it('loadDetail은 없는 등록 건(404 DRAFT_NOT_FOUND)이면 null이다', async () => {
    serve({ status: 404, data: errorBody('DRAFT_NOT_FOUND', '등록 건을 찾을 수 없습니다.') });

    expect(await createApiProductResubmitSource().loadDetail('missing')).toBeNull();
  });

  it('loadDetail은 그 밖의 오류(403 FORBIDDEN_COMPANY)를 그대로 던진다', async () => {
    serve({ status: 403, data: errorBody('FORBIDDEN_COMPANY', '다른 기업의 등록 건입니다.') });

    await expect(createApiProductResubmitSource().loadDetail('x')).rejects.toMatchObject({
      status: 403,
      code: 'FORBIDDEN_COMPANY',
    });
  });

  it('saveRevision은 POST …/revisions로 입력을 그대로 보내고 문구 검사 결과를 돌려준다', async () => {
    const checked = { result: 'pass', hits: [], checkedAt: '2026-11-09T01:00:00Z' };
    serve({
      status: 201,
      data: {
        id: 'd4',
        revisionNo: 3,
        productCheck: checked,
        createdAt: '2026-11-09T01:00:00Z',
      },
    });

    const saved = await createApiProductResubmitSource().saveRevision(
      MOCK_REJECTED_DRAFT_ID,
      DRAFT,
    );

    expect(server?.calls[0]).toMatchObject({
      method: 'POST',
      url: `/product-drafts/${MOCK_REJECTED_DRAFT_ID}/revisions`,
      body: DRAFT,
    });
    expect(saved).toEqual({ productCheck: checked });
  });

  it('submit은 POST …/submit을 Idempotency-Key와 함께 보낸다', async () => {
    serve({ status: 201, data: SUBMITTED });

    await createApiProductResubmitSource().submit(MOCK_REJECTED_DRAFT_ID);

    expect(server?.calls[0]).toMatchObject({
      method: 'POST',
      url: `/product-drafts/${MOCK_REJECTED_DRAFT_ID}/submit`,
    });
    expect(keysOf()[0]).toMatch(/^submit-/);
  });

  // 키 규칙: frontend ADR 2026-11-04-product-submit-idempotency-key
  it.each([
    ['응답 없음', 'network-error' as MockApiReply],
    ['5xx', { status: 500, data: errorBody('INTERNAL_ERROR', '서버 오류') } as MockApiReply],
    [
      'UNEXPECTED_RESPONSE(2xx인데 본문 모양이 틀림)',
      { status: 201, data: { oops: 1 } } as MockApiReply,
    ],
  ])('결과를 모르는 실패(%s) 뒤 다시 보내면 같은 키를 쓴다', async (_name, unknown) => {
    serve(unknown, { status: 201, data: SUBMITTED });
    const source = createApiProductResubmitSource();

    await expect(source.submit(MOCK_REJECTED_DRAFT_ID)).rejects.toBeDefined();
    await source.submit(MOCK_REJECTED_DRAFT_ID);

    const [first, second] = keysOf();
    expect(second).toBe(first);
  });

  it('업무 오류(4xx) 뒤에는 키를 버려 다음 요청은 새 키다', async () => {
    serve(
      { status: 409, data: errorBody('CONFLICT', '반려된 내용 그대로는 요청할 수 없습니다.') },
      { status: 201, data: SUBMITTED },
    );
    const source = createApiProductResubmitSource();

    await expect(source.submit(MOCK_REJECTED_DRAFT_ID)).rejects.toMatchObject({ status: 409 });
    await source.submit(MOCK_REJECTED_DRAFT_ID);

    const [first, second] = keysOf();
    expect(second).not.toBe(first);
  });

  it('성공(201) 뒤에는 키를 버려 다음 요청은 새 키다', async () => {
    serve({ status: 201, data: SUBMITTED });
    const source = createApiProductResubmitSource();

    await source.submit(MOCK_REJECTED_DRAFT_ID);
    await source.submit(MOCK_REJECTED_DRAFT_ID);

    const [first, second] = keysOf();
    expect(second).not.toBe(first);
  });

  it('결과를 모르는 채 남은 키는 resetSubmitKey(수정본 저장 성공)로 버린다', async () => {
    serve('network-error', { status: 201, data: SUBMITTED });
    const source = createApiProductResubmitSource();

    await expect(source.submit(MOCK_REJECTED_DRAFT_ID)).rejects.toBeDefined();
    source.resetSubmitKey(MOCK_REJECTED_DRAFT_ID);
    await source.submit(MOCK_REJECTED_DRAFT_ID);

    const [first, second] = keysOf();
    expect(second).not.toBe(first);
  });
});
