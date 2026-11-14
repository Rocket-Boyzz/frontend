import { afterEach, describe, expect, it } from 'vitest';
import { errorBody, mockApi } from '../test/mockApi';
import { CLIENT_ERROR_CODES } from './apiError';
import {
  fetchVirtualOrderSummary,
  VIRTUAL_ORDER_SUMMARY_PATH,
  VIRTUAL_ORDER_SUMMARY_QUERY_KEY,
} from './virtualOrderSummary';
import { VIRTUAL_ORDERS_QUERY_KEY } from './virtualOrders';

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
});

describe('가상 주문 합계(ROC-339, 잠정 계약 GET /virtual-orders/summary)', () => {
  it('ROC-339: 잠정 경로로 요청하고 totalAmount·orderCount를 그대로 돌려준다', async () => {
    server = mockApi(() => ({ status: 200, data: { totalAmount: 16900, orderCount: 2 } }));

    await expect(fetchVirtualOrderSummary()).resolves.toEqual({
      totalAmount: 16900,
      orderCount: 2,
    });
    expect(VIRTUAL_ORDER_SUMMARY_PATH).toBe('/virtual-orders/summary');
    expect(server.calls).toHaveLength(1);
    expect(server.calls[0]).toMatchObject({ method: 'GET', url: '/virtual-orders/summary' });
  });

  it('ROC-339: 주문이 없으면 0·0을 그대로 돌려준다', async () => {
    server = mockApi(() => ({ status: 200, data: { totalAmount: 0, orderCount: 0 } }));

    await expect(fetchVirtualOrderSummary()).resolves.toEqual({ totalAmount: 0, orderCount: 0 });
  });

  it('ROC-339: 서버가 더 보낸 필드는 버린다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { totalAmount: 100, orderCount: 1, productCount: 3 },
    }));

    await expect(fetchVirtualOrderSummary()).resolves.toStrictEqual({
      totalAmount: 100,
      orderCount: 1,
    });
  });

  it.each([
    ['본문이 없음', undefined],
    ['totalAmount가 없음', { orderCount: 1 }],
    ['orderCount가 없음', { totalAmount: 100 }],
    ['금액이 문자열', { totalAmount: '100', orderCount: 1 }],
    ['금액이 소수', { totalAmount: 100.5, orderCount: 1 }],
    ['금액이 음수', { totalAmount: -1, orderCount: 1 }],
    ['건수가 음수', { totalAmount: 0, orderCount: -1 }],
    ['건수가 null', { totalAmount: 0, orderCount: null }],
  ])('ROC-339: 응답 모양이 다르면(%s) UNEXPECTED_RESPONSE 오류를 던진다', async (_, data) => {
    server = mockApi(() => ({ status: 200, data }));

    await expect(fetchVirtualOrderSummary()).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
      status: 200,
    });
  });

  it('ROC-339: 서버 오류(CONSUMER_ONLY)는 ApiError로 던진다', async () => {
    server = mockApi(() => ({
      status: 403,
      data: errorBody('CONSUMER_ONLY', '소비자만 쓸 수 있어요.'),
    }));

    await expect(fetchVirtualOrderSummary()).rejects.toMatchObject({
      status: 403,
      code: 'CONSUMER_ONLY',
    });
  });

  it('ROC-339: 쿼리 키는 주문 쿼리 뿌리 아래에 있어 주문 완료 때의 무효화(뿌리)에 함께 다시 조회된다', () => {
    expect(VIRTUAL_ORDER_SUMMARY_QUERY_KEY.slice(0, VIRTUAL_ORDERS_QUERY_KEY.length)).toEqual([
      ...VIRTUAL_ORDERS_QUERY_KEY,
    ]);
  });
});
