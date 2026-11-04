import { afterEach, describe, expect, it } from 'vitest';
import { errorBody, mockApi } from '../test/mockApi';
import { CLIENT_ERROR_CODES } from './apiError';
import { IDEMPOTENCY_KEY_HEADER } from './idempotency';
import { hideCompanyProduct } from './companyProducts';

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
});

const PRODUCT_ID = '0b7e9c52-0000-4000-8000-000000000003';
const HIDDEN = {
  id: PRODUCT_ID,
  name: '버터풍미 오징어채',
  price: 4900,
  status: 'hidden',
  listedAt: '2026-11-03T01:00:00Z',
  productDraftId: '5f6d3e1a-8b2c-4d7e-9a10-3c4b5d6e7f80',
};

describe('자사 상품 내리기 API (ROC-49)', () => {
  it('ROC-49: PATCH /company/products/{id} 로 { status: "hidden" }만 보낸다(Idempotency-Key 없음)', async () => {
    server = mockApi(() => ({ status: 200, data: HIDDEN }));

    const product = await hideCompanyProduct(PRODUCT_ID);

    expect(server.calls[0]).toMatchObject({
      method: 'PATCH',
      url: `/company/products/${PRODUCT_ID}`,
      body: { status: 'hidden' },
    });
    expect(server.calls[0].headers.has(IDEMPOTENCY_KEY_HEADER)).toBe(false);
    expect(product).toEqual(HIDDEN);
  });

  it('ROC-49: 이미 내린 상품도 200이라 같은 결과로 받는다(멱등)', async () => {
    server = mockApi(() => ({ status: 200, data: HIDDEN }));

    await hideCompanyProduct(PRODUCT_ID);
    await expect(hideCompanyProduct(PRODUCT_ID)).resolves.toEqual(HIDDEN);
  });

  it('ROC-49: 등록 건과 이어지지 않은 상품이면 productDraftId는 null이다', async () => {
    server = mockApi(() => ({ status: 200, data: { ...HIDDEN, productDraftId: null } }));

    await expect(hideCompanyProduct(PRODUCT_ID)).resolves.toMatchObject({ productDraftId: null });
  });

  it('ROC-49: 상품 id는 경로에 맞게 인코딩한다', async () => {
    server = mockApi(() => ({ status: 200, data: HIDDEN }));

    await hideCompanyProduct('a/b');

    expect(server.calls[0].url).toBe('/company/products/a%2Fb');
  });

  it('ROC-49: 응답 형식이 다르면 UNEXPECTED_RESPONSE로 실패한다', async () => {
    for (const data of [
      { ...HIDDEN, status: 'listed' },
      { ...HIDDEN, price: '4900' },
      { ...HIDDEN, id: '' },
      { ...HIDDEN, productDraftId: 3 },
      null,
    ]) {
      server?.restore();
      server = mockApi(() => ({ status: 200, data }));
      await expect(hideCompanyProduct(PRODUCT_ID)).rejects.toMatchObject({
        code: CLIENT_ERROR_CODES.unexpectedResponse,
        status: 200,
      });
    }
  });

  it('ROC-49: 403·404·400 오류를 서버 코드·문구·requestId와 함께 던진다', async () => {
    const cases = [
      { status: 403, code: 'FORBIDDEN', message: '기업만 사용할 수 있습니다.' },
      { status: 403, code: 'FORBIDDEN_COMPANY', message: '다른 기업의 상품입니다.' },
      { status: 404, code: 'PRODUCT_NOT_FOUND', message: '상품을 찾을 수 없습니다.' },
      { status: 400, code: 'INVALID_STATUS', message: '상품은 내리기(hidden)만 할 수 있습니다.' },
      { status: 400, code: 'INVALID_INPUT', message: '입력 값을 확인해 주세요.' },
    ];
    for (const { status, code, message } of cases) {
      server?.restore();
      server = mockApi(() => ({ status, data: errorBody(code, message) }));
      await expect(hideCompanyProduct(PRODUCT_ID)).rejects.toMatchObject({
        status,
        code,
        message,
        requestId: 'req_test',
      });
    }
  });
});
