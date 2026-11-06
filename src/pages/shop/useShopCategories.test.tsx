import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { CATEGORIES_QUERY_KEY } from '../../api/categories';
import { errorBody, mockApi } from '../../test/mockApi';
import { createTestQueryClient } from '../../test/renderWithRoute';
import { SHOP_CATEGORY_MOCKS } from './categoryMocks';
import { useShopCategories } from './useShopCategories';

/*
 * TC 시나리오 없음: ROC-36 — 장보기 분류 목록을 GET /categories로 받아 로딩·오류 상태와 함께 돌려준다.
 */

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
});

function wrapperFor(queryClient: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

describe('useShopCategories (ROC-36)', () => {
  it('ROC-36: 처음에는 불러오는 중이고, 응답이 오면 GET /categories의 items를 돌려준다', async () => {
    server = mockApi(() => ({ status: 200, data: SHOP_CATEGORY_MOCKS }));
    const { result } = renderHook(() => useShopCategories(), {
      wrapper: wrapperFor(createTestQueryClient()),
    });

    expect(result.current.isLoading).toBe(true);
    expect(result.current.categories).toEqual([]);

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.categories).toEqual(SHOP_CATEGORY_MOCKS.items);
    expect(result.current.error).toBeUndefined();
    expect(server.calls.map((call) => `${call.method} ${call.url}`)).toEqual(['GET /categories']);
  });

  it('ROC-36: 이미 받아 둔 분류(상품 생성 도우미·운영자 심사와 같은 캐시)는 다시 부르지 않는다', async () => {
    server = mockApi(() => ({ status: 500, data: errorBody('UNEXPECTED', '부르면 안 되는 요청') }));
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(CATEGORIES_QUERY_KEY, SHOP_CATEGORY_MOCKS);
    const { result } = renderHook(() => useShopCategories(), { wrapper: wrapperFor(queryClient) });

    expect(result.current.isLoading).toBe(false);
    expect(result.current.categories).toEqual(SHOP_CATEGORY_MOCKS.items);
    expect(server.calls).toEqual([]);
  });

  it('ROC-36: 조회가 실패하면 오류를 돌려주고, retry하면 다시 불러온다', async () => {
    let shouldFail = true;
    server = mockApi(() =>
      shouldFail
        ? { status: 500, data: errorBody('INTERNAL_ERROR', '서버 내부 오류', undefined) }
        : { status: 200, data: SHOP_CATEGORY_MOCKS },
    );
    const { result } = renderHook(() => useShopCategories(), {
      wrapper: wrapperFor(createTestQueryClient()),
    });

    await waitFor(() => expect(result.current.error).toBeDefined());
    expect(result.current.isLoading).toBe(false);
    expect(result.current.categories).toEqual([]);
    expect(result.current.error?.requestId).toBe('req_test');
    expect(result.current.error?.title).toBe('카테고리를 불러오지 못했어요');

    shouldFail = false;
    act(() => result.current.retry());

    await waitFor(() => expect(result.current.categories).toEqual(SHOP_CATEGORY_MOCKS.items));
    expect(result.current.error).toBeUndefined();
  });

  it('ROC-36: enabled가 false이면 부르지 않고 불러오는 중으로도 보지 않는다', () => {
    server = mockApi(() => ({ status: 200, data: SHOP_CATEGORY_MOCKS }));
    const { result } = renderHook(() => useShopCategories({ enabled: false }), {
      wrapper: wrapperFor(createTestQueryClient()),
    });

    expect(result.current.isLoading).toBe(false);
    expect(result.current.categories).toEqual([]);
    expect(server.calls).toEqual([]);
  });
});
