import { afterEach, describe, expect, it } from 'vitest';
import { errorBody, mockApi } from '../test/mockApi';
import { ApiError, CLIENT_ERROR_CODES } from './apiError';
import { IDEMPOTENCY_KEY_HEADER } from './idempotency';
import {
  createVirtualOrder,
  getVirtualOrder,
  getVirtualOrdersPage,
  PRICE_RATING_ALREADY_SUBMITTED_CODE,
  submitPriceRating,
  VIRTUAL_ORDERS_PATH,
} from './virtualOrders';

const PRODUCT_ID = '3f6b2c1e-8a4d-4f7e-9b21-5c0d7e8a1f42';
const IDEMPOTENCY_KEY = '0b7c6f4e-1d2a-4c3b-9e8f-7a6b5c4d3e2f';

const CREATED_ORDER = {
  id: '6a1f0c2d-3b4e-4f5a-8b6c-7d8e9f0a1b2c',
  orderNo: 'VO-20261030-0001',
  purchasePath: 'direct',
  totalAmount: 9000,
  payLabel: '새벽카드',
  items: [
    {
      productId: PRODUCT_ID,
      productName: '불맛 마라 비빔면',
      presentedPrice: 4500,
      quantity: 2,
      imageUrl: 'https://cdn.example.com/products/mara.jpg',
      productStatus: 'listed',
      productType: 'existing',
      priceRating: null,
    },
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

describe('가상 주문 목록·상세 API (ROC-40)', () => {
  it('ROC-40: GET /virtual-orders 에 size=20을 보내고 cursor는 있을 때만 붙인다', async () => {
    server = mockApi(() => ({ status: 200, data: { items: [], nextCursor: null } }));

    await getVirtualOrdersPage();
    await getVirtualOrdersPage({ cursor: 'abc=' });

    expect(server.calls.map((call) => [call.method, call.url])).toEqual([
      ['GET', '/virtual-orders?size=20'],
      ['GET', '/virtual-orders?size=20&cursor=abc%3D'],
    ]);
  });

  it('ROC-40: 주문 목록은 받은 순서대로 돌려주고 nextCursor가 없으면 null이다', async () => {
    const second = { ...CREATED_ORDER, id: 'order-2', orderNo: 'VO-20261030-0002' };
    server = mockApi(() => ({
      status: 200,
      data: { items: [second, CREATED_ORDER], nextCursor: 'next-1' },
    }));

    await expect(getVirtualOrdersPage()).resolves.toEqual({
      items: [second, CREATED_ORDER],
      nextCursor: 'next-1',
    });

    server.restore();
    server = mockApi(() => ({ status: 200, data: { items: [CREATED_ORDER], nextCursor: null } }));
    await expect(getVirtualOrdersPage()).resolves.toMatchObject({ nextCursor: null });
  });

  it.each([
    ['items가 배열이 아님', { items: null, nextCursor: null }],
    [
      '주문 한 건의 모양이 틀림',
      { items: [{ ...CREATED_ORDER, orderNo: undefined }], nextCursor: null },
    ],
    ['본문이 없음', undefined],
  ])('ROC-40: 목록 응답 모양이 다르면(%s) UNEXPECTED_RESPONSE 오류를 던진다', async (_, data) => {
    server = mockApi(() => ({ status: 200, data }));

    await expect(getVirtualOrdersPage()).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
      status: 200,
    });
  });

  it('ROC-40: 목록 조회의 서버 오류(CONSUMER_ONLY)는 ApiError로 던진다', async () => {
    server = mockApi(() => ({
      status: 403,
      data: errorBody('CONSUMER_ONLY', '소비자만 쓸 수 있어요.'),
    }));

    await expect(getVirtualOrdersPage()).rejects.toMatchObject({
      status: 403,
      code: 'CONSUMER_ONLY',
    });
  });

  it('ROC-40: 주문 상세는 GET /virtual-orders/{id} 로 한 건을 돌려준다', async () => {
    server = mockApi(() => ({ status: 200, data: CREATED_ORDER }));

    await expect(getVirtualOrder(CREATED_ORDER.id)).resolves.toEqual(CREATED_ORDER);
    expect(server.calls[0]).toMatchObject({
      method: 'GET',
      url: `/virtual-orders/${CREATED_ORDER.id}`,
    });
  });

  it.each([
    [404, 'ORDER_NOT_FOUND'],
    [403, 'FORBIDDEN_ORDER'],
  ])('ROC-40: 주문 상세의 %i %s 오류를 ApiError로 던진다', async (status, code) => {
    server = mockApi(() => ({ status, data: errorBody(code, '안내') }));

    await expect(getVirtualOrder(CREATED_ORDER.id)).rejects.toMatchObject({ status, code });
  });
});

describe('가상 주문 품목의 상품 이미지·진열 상태(ROC-296, backend ROC-309 응답 그대로)', () => {
  const IMAGE_URL = 'https://cdn.example.com/products/chips.jpg';

  function orderWithItem(extra: Record<string, unknown>) {
    return { ...CREATED_ORDER, items: [{ ...CREATED_ORDER.items[0], ...extra }] };
  }

  async function readFirstItem(extra: Record<string, unknown>) {
    server = mockApi(() => ({ status: 200, data: orderWithItem(extra) }));
    const order = await getVirtualOrder(CREATED_ORDER.id);
    return order.items[0];
  }

  it('ROC-296: imageUrl과 productStatus를 응답 그대로 읽는다', async () => {
    await expect(readFirstItem({ imageUrl: IMAGE_URL, productStatus: 'hidden' })).resolves.toEqual(
      expect.objectContaining({ imageUrl: IMAGE_URL, productStatus: 'hidden' }),
    );
  });

  it('ROC-296: 대표 이미지가 없으면 imageUrl은 null이다', async () => {
    await expect(readFirstItem({ imageUrl: null, productStatus: 'listed' })).resolves.toEqual(
      expect.objectContaining({ imageUrl: null, productStatus: 'listed' }),
    );
  });

  it.each([
    ['imageUrl이 없음', { imageUrl: undefined }],
    ['imageUrl이 문자열도 null도 아님', { imageUrl: 42 }],
    ['productStatus가 없음', { productStatus: undefined }],
    ['productStatus가 모르는 값', { productStatus: 'deleted' }],
  ])('ROC-296: %s이면 UNEXPECTED_RESPONSE 오류를 던진다', async (_, extra) => {
    server = mockApi(() => ({ status: 200, data: orderWithItem(extra) }));

    await expect(getVirtualOrder(CREATED_ORDER.id)).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
      status: 200,
    });
  });

  it('ROC-296: 주문 목록 조회도 같은 필드를 읽는다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: {
        items: [orderWithItem({ imageUrl: IMAGE_URL, productStatus: 'listed' })],
        nextCursor: null,
      },
    }));

    const page = await getVirtualOrdersPage();

    expect(page.items[0].items[0]).toMatchObject({ imageUrl: IMAGE_URL, productStatus: 'listed' });
  });

  it('ROC-296: 주문 생성(201) 응답도 같은 필드를 읽는다', async () => {
    server = mockApi(() => ({
      status: 201,
      data: orderWithItem({ imageUrl: null, productStatus: 'listed' }),
    }));

    const order = await createVirtualOrder(REQUEST, IDEMPOTENCY_KEY);

    expect(order.items[0]).toMatchObject({ imageUrl: null, productStatus: 'listed' });
  });
});

describe('가상 주문 품목의 상품 유형·가격 평가(ROC-315, backend ROC-314 응답 그대로)', () => {
  const ITEM = CREATED_ORDER.items[0];

  it.each([
    ['existing', null],
    ['upcoming', null],
    ['upcoming', 'expensive'],
    ['upcoming', 'fair'],
    ['upcoming', 'cheap'],
  ] as const)('상품 유형 %s·가격 평가 %s을 그대로 읽는다', async (productType, priceRating) => {
    server = mockApi(() => ({
      status: 200,
      data: { ...CREATED_ORDER, items: [{ ...ITEM, productType, priceRating }] },
    }));

    const order = await getVirtualOrder('o-1');

    expect(order.items[0]).toMatchObject({ productType, priceRating });
  });

  it.each([
    ['productType이 없음', { productType: undefined, priceRating: null }],
    ['productType이 모르는 값', { productType: 'test', priceRating: null }],
    ['priceRating 키가 없음', { productType: 'upcoming', priceRating: undefined }],
    ['priceRating이 모르는 값', { productType: 'upcoming', priceRating: 'good' }],
  ])('품목 모양이 다르면(%s) UNEXPECTED_RESPONSE 오류를 던진다', async (_, fields) => {
    server = mockApi(() => ({
      status: 200,
      data: { ...CREATED_ORDER, items: [{ ...ITEM, ...fields }] },
    }));

    await expect(getVirtualOrder('o-1')).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
    });
  });
});

describe('가격 평가 저장 API (ROC-315, 공통 ADR-073)', () => {
  const ORDER_ID = CREATED_ORDER.id;
  const SAVED = {
    virtualOrderId: ORDER_ID,
    productId: PRODUCT_ID,
    rating: 'fair',
    createdAt: '2026-11-12T01:00:00Z',
  };

  it('POST /virtual-orders/{id}/price-ratings 로 상품 id와 답만 보내고 Idempotency-Key는 붙이지 않는다', async () => {
    server = mockApi(() => ({ status: 201, data: SAVED }));

    await submitPriceRating(ORDER_ID, { productId: PRODUCT_ID, rating: 'fair' });

    const [call] = server.calls;
    expect(call).toMatchObject({
      method: 'POST',
      url: `/virtual-orders/${ORDER_ID}/price-ratings`,
      body: { productId: PRODUCT_ID, rating: 'fair' },
    });
    expect(call.headers.get(IDEMPOTENCY_KEY_HEADER)).toBeUndefined();
  });

  it('201 본문(감싸지 않은 객체)을 확인해 돌려준다', async () => {
    server = mockApi(() => ({ status: 201, data: SAVED }));

    await expect(
      submitPriceRating(ORDER_ID, { productId: PRODUCT_ID, rating: 'fair' }),
    ).resolves.toEqual(SAVED);
  });

  it.each([
    ['rating이 모르는 값', { ...SAVED, rating: 'good' }],
    ['productId가 없음', { ...SAVED, productId: undefined }],
    ['본문이 없음', undefined],
  ])('응답 모양이 다르면(%s) UNEXPECTED_RESPONSE 오류를 던진다', async (_, data) => {
    server = mockApi(() => ({ status: 201, data }));

    await expect(
      submitPriceRating(ORDER_ID, { productId: PRODUCT_ID, rating: 'fair' }),
    ).rejects.toMatchObject({ code: CLIENT_ERROR_CODES.unexpectedResponse });
  });

  it('409 PRICE_RATING_ALREADY_SUBMITTED는 code와 details.rating을 담은 ApiError로 던진다', async () => {
    server = mockApi(() => ({
      status: 409,
      data: errorBody(PRICE_RATING_ALREADY_SUBMITTED_CODE, '이미 제출했습니다.', {
        rating: 'cheap',
      }),
    }));

    const error = await submitPriceRating(ORDER_ID, {
      productId: PRODUCT_ID,
      rating: 'fair',
    }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 409,
      code: 'PRICE_RATING_ALREADY_SUBMITTED',
      details: { rating: 'cheap' },
    });
  });
});
