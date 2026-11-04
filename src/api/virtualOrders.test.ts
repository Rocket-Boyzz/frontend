import { afterEach, describe, expect, it } from 'vitest';
import { errorBody, mockApi } from '../test/mockApi';
import { ApiError, CLIENT_ERROR_CODES } from './apiError';
import { IDEMPOTENCY_KEY_HEADER } from './idempotency';
import { createVirtualOrder, VIRTUAL_ORDERS_PATH } from './virtualOrders';

const PRODUCT_ID = '3f6b2c1e-8a4d-4f7e-9b21-5c0d7e8a1f42';
const IDEMPOTENCY_KEY = '0b7c6f4e-1d2a-4c3b-9e8f-7a6b5c4d3e2f';

const CREATED_ORDER = {
  id: '6a1f0c2d-3b4e-4f5a-8b6c-7d8e9f0a1b2c',
  orderNo: 'VO-20261030-0001',
  purchasePath: 'direct',
  totalAmount: 9000,
  payLabel: '새벽카드',
  items: [
    { productId: PRODUCT_ID, productName: '불맛 마라 비빔면', presentedPrice: 4500, quantity: 2 },
  ],
  createdAt: '2026-10-30T01:02:03.456Z',
};

const REQUEST = {
  purchasePath: 'direct',
  items: [{ productId: PRODUCT_ID, quantity: 2 }],
  payLabel: '새벽카드',
} as const;

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
});

describe('가상 주문 API (ROC-34)', () => {
  it('ROC-34: POST /virtual-orders 로 구매 경로·상품 id·수량·결제 수단 이름만 보내고 Idempotency-Key 헤더를 붙인다', async () => {
    server = mockApi(() => ({ status: 201, data: CREATED_ORDER }));

    await createVirtualOrder(REQUEST, IDEMPOTENCY_KEY);

    const [call] = server.calls;
    expect(call).toMatchObject({ method: 'POST', url: VIRTUAL_ORDERS_PATH });
    expect(VIRTUAL_ORDERS_PATH).toBe('/virtual-orders');
    // 가격·합계·상품명은 서버가 계산·기록한다. 브라우저 값은 보내지 않는다.
    expect(call.body).toEqual({
      purchasePath: 'direct',
      items: [{ productId: PRODUCT_ID, quantity: 2 }],
      payLabel: '새벽카드',
    });
    expect(call.headers.get(IDEMPOTENCY_KEY_HEADER)).toBe(IDEMPOTENCY_KEY);
    expect(IDEMPOTENCY_KEY_HEADER).toBe('Idempotency-Key');
  });

  it('ROC-34: 201 응답을 확인해 주문을 돌려준다', async () => {
    server = mockApi(() => ({ status: 201, data: CREATED_ORDER }));

    await expect(createVirtualOrder(REQUEST, IDEMPOTENCY_KEY)).resolves.toEqual(CREATED_ORDER);
  });

  it('ROC-34: payLabel이 null인 응답도 받는다', async () => {
    server = mockApi(() => ({ status: 201, data: { ...CREATED_ORDER, payLabel: null } }));

    await expect(createVirtualOrder(REQUEST, IDEMPOTENCY_KEY)).resolves.toMatchObject({
      payLabel: null,
    });
  });

  it('ROC-34: 21억이 넘는 합계(정수)도 받는다', async () => {
    const totalAmount = 4_455_000_000;
    server = mockApi(() => ({ status: 201, data: { ...CREATED_ORDER, totalAmount } }));

    await expect(createVirtualOrder(REQUEST, IDEMPOTENCY_KEY)).resolves.toMatchObject({
      totalAmount,
    });
  });

  it.each([
    ['orderNo가 없음', { ...CREATED_ORDER, orderNo: undefined }],
    ['totalAmount가 정수가 아님', { ...CREATED_ORDER, totalAmount: 9000.5 }],
    ['totalAmount가 문자열', { ...CREATED_ORDER, totalAmount: '9000' }],
    ['items가 배열이 아님', { ...CREATED_ORDER, items: null }],
    [
      '상품 줄의 수량이 없음',
      { ...CREATED_ORDER, items: [{ ...CREATED_ORDER.items[0], quantity: undefined }] },
    ],
    ['payLabel이 숫자', { ...CREATED_ORDER, payLabel: 1 }],
    ['본문이 없음', undefined],
  ])('ROC-34: 응답 모양이 다르면(%s) UNEXPECTED_RESPONSE 오류를 던진다', async (_, data) => {
    server = mockApi(() => ({ status: 201, data }));

    await expect(createVirtualOrder(REQUEST, IDEMPOTENCY_KEY)).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
      status: 201,
    });
  });

  it('ROC-34: 서버 오류는 공통 오류 형식의 code·message·requestId를 담은 ApiError로 던진다', async () => {
    server = mockApi(() => ({
      status: 400,
      data: errorBody('PRODUCT_NOT_LISTED', '진열 중이 아닌 상품입니다.'),
    }));

    const error = await createVirtualOrder(REQUEST, IDEMPOTENCY_KEY).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 400,
      code: 'PRODUCT_NOT_LISTED',
      message: '진열 중이 아닌 상품입니다.',
      requestId: 'req_test',
    });
  });
});
