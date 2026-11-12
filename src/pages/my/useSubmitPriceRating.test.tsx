import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PRICE_RATING_ALREADY_SUBMITTED_CODE } from '../../api/virtualOrders';
import { errorBody, mockApi } from '../../test/mockApi';
import { useSubmitPriceRating } from './useSubmitPriceRating';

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
  return { ...hook, invalidate };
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
