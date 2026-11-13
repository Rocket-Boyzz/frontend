import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  PRICE_RATING_ALREADY_SUBMITTED_CODE,
  VIRTUAL_ORDERS_QUERY_KEY,
  type VirtualOrder,
} from '../../api/virtualOrders';
import { errorBody, mockApi } from '../../test/mockApi';
import { MOCK_VIRTUAL_ORDERS } from './myOrderMocks';
import { useSubmitPriceRating, withPriceRating } from './useSubmitPriceRating';

const SUBMISSION = { orderId: 'order-1', productId: 'product-1', rating: 'fair' } as const;

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
});

function renderSubmit() {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const hook = renderHook(() => useSubmitPriceRating(), { wrapper });
  return { ...hook, invalidate, queryClient };
}

const LIST_KEY = [...VIRTUAL_ORDERS_QUERY_KEY, 'list'];

function unanswered(): VirtualOrder {
  const [base] = MOCK_VIRTUAL_ORDERS;
  return {
    ...base,
    id: 'order-1',
    items: [
      { ...base.items[0], productId: 'product-1', productType: 'upcoming', priceRating: null },
      { ...base.items[0], productId: 'product-2', productType: 'upcoming', priceRating: null },
    ],
  };
}

function seed(queryClient: QueryClient) {
  queryClient.setQueryData(LIST_KEY, {
    pages: [{ items: [unanswered()], nextCursor: null }],
    pageParams: [null],
  });
}

function cachedRatings(queryClient: QueryClient) {
  const data = queryClient.getQueryData<{ pages: { items: VirtualOrder[] }[] }>(LIST_KEY);
  return data?.pages[0].items[0].items.map((item) => item.priceRating);
}

// TC 시나리오 없음: ROC-315 — 가격 평가 저장 뒤 주문 목록 무효화, 409는 성공 처리, 그 밖의 오류는 거절.
describe('useSubmitPriceRating(ROC-315)', () => {
  it('저장되면 이행하고 주문 목록 쿼리를 무효화한다', async () => {
    server = mockApi(() => ({
      status: 201,
      data: { virtualOrderId: 'order-1', productId: 'product-1', rating: 'fair', createdAt: 'x' },
    }));
    const { result, invalidate } = renderSubmit();

    await expect(result.current(SUBMISSION)).resolves.toBeUndefined();

    expect(server.calls).toHaveLength(1);
    expect(server.calls[0]).toMatchObject({
      method: 'POST',
      url: '/virtual-orders/order-1/price-ratings',
      body: { productId: 'product-1', rating: 'fair' },
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['virtual-orders'] });
  });

  it('409 PRICE_RATING_ALREADY_SUBMITTED는 이미 저장된 것이라 성공처럼 이행하고 목록을 무효화한다', async () => {
    server = mockApi(() => ({
      status: 409,
      data: errorBody(PRICE_RATING_ALREADY_SUBMITTED_CODE, '이미 제출했습니다.', {
        rating: 'cheap',
      }),
    }));
    const { result, invalidate } = renderSubmit();

    await expect(result.current(SUBMISSION)).resolves.toBeUndefined();

    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['virtual-orders'] });
  });

  it('ROC-315: 저장되면 주문 목록 캐시의 그 품목 priceRating을 고른 값으로 바꾼다(다시 받기가 실패해도 다시 묻지 않게)', async () => {
    server = mockApi(() => ({
      status: 201,
      data: { virtualOrderId: 'order-1', productId: 'product-1', rating: 'fair', createdAt: 'x' },
    }));
    const { result, queryClient } = renderSubmit();
    seed(queryClient);

    await result.current(SUBMISSION);

    expect(cachedRatings(queryClient)).toEqual(['fair', null]);
  });

  it('ROC-315: 409 이미 저장돼 성공 처리한 경우에도 캐시에 고른 값을 넣는다', async () => {
    server = mockApi(() => ({
      status: 409,
      data: errorBody(PRICE_RATING_ALREADY_SUBMITTED_CODE, '이미 제출했습니다.', {
        rating: 'cheap',
      }),
    }));
    const { result, queryClient } = renderSubmit();
    seed(queryClient);

    await result.current(SUBMISSION);

    expect(cachedRatings(queryClient)).toEqual(['fair', null]);
  });

  it('ROC-315: 저장하지 못하면(그 밖의 오류) 캐시를 바꾸지 않아 다시 물을 수 있다', async () => {
    server = mockApi(() => ({ status: 500, data: errorBody('INTERNAL_ERROR', '실패') }));
    const { result, queryClient } = renderSubmit();
    seed(queryClient);

    await expect(result.current(SUBMISSION)).rejects.toMatchObject({ status: 500 });

    expect(cachedRatings(queryClient)).toEqual([null, null]);
  });

  it.each([
    [400, 'PRICE_RATING_NOT_ALLOWED'],
    [403, 'FORBIDDEN_ORDER'],
    [404, 'ORDER_ITEM_NOT_FOUND'],
    [500, 'INTERNAL_ERROR'],
  ])(
    '%s %s는 거절하고 목록을 무효화하지 않는다(줄이 남아 다시 고를 수 있다)',
    async (status, code) => {
      server = mockApi(() => ({ status, data: errorBody(code, '실패') }));
      const { result, invalidate } = renderSubmit();

      await expect(result.current(SUBMISSION)).rejects.toMatchObject({ code, status });

      expect(invalidate).not.toHaveBeenCalled();
    },
  );

  it('연결 실패도 거절하고 자동으로 다시 보내지 않는다', async () => {
    server = mockApi(() => 'network-error');
    const { result } = renderSubmit();

    await expect(result.current(SUBMISSION)).rejects.toMatchObject({ code: 'NETWORK_ERROR' });

    expect(server.calls).toHaveLength(1);
  });

  it('돌려주는 함수는 다시 그려도 같다(memo 카드가 다시 그려지지 않는다)', () => {
    server = mockApi(() => ({ status: 201, data: {} }));
    const { result, rerender } = renderSubmit();
    const first = result.current;

    rerender();

    expect(result.current).toBe(first);
  });
});

describe('withPriceRating(ROC-315)', () => {
  const data = { pages: [{ items: [unanswered()], nextCursor: null }], pageParams: [null] };

  it('그 주문·품목만 새 객체로 바꾸고 다른 주문·품목은 같은 참조로 둔다', () => {
    const other = { ...unanswered(), id: 'order-2' };
    const twoOrders = { ...data, pages: [{ items: [unanswered(), other], nextCursor: null }] };

    const next = withPriceRating(twoOrders, 'order-1', 'product-2', 'cheap');

    expect(next?.pages[0].items[0].items.map((item) => item.priceRating)).toEqual([null, 'cheap']);
    expect(next?.pages[0].items[0].items[0]).toBe(twoOrders.pages[0].items[0].items[0]);
    expect(next?.pages[0].items[1]).toBe(other);
  });

  it('해당 품목이 없거나 이미 그 값이면 같은 데이터를 돌려준다', () => {
    expect(withPriceRating(data, 'order-9', 'product-1', 'fair')).toBe(data);
    expect(withPriceRating(data, 'order-1', 'product-9', 'fair')).toBe(data);
    const rated = withPriceRating(data, 'order-1', 'product-1', 'fair');
    expect(withPriceRating(rated, 'order-1', 'product-1', 'fair')).toBe(rated);
  });

  it('캐시가 없으면 없는 채로 둔다', () => {
    expect(withPriceRating(undefined, 'order-1', 'product-1', 'fair')).toBeUndefined();
  });
});
