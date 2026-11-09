import { useInfiniteQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import type { ApiError } from '../../api/apiError';
import {
  getVirtualOrdersPage,
  VIRTUAL_ORDERS_QUERY_KEY,
  type VirtualOrder,
  type VirtualOrderPage,
} from '../../api/virtualOrders';
import { toLoadError } from '../../components/shop/loadError';
import type { LoadError } from '../../components/shop/LoadErrorNotice';

/** 주문 목록 쿼리 키. 주문을 만들면 VIRTUAL_ORDERS_QUERY_KEY(뿌리)로 무효화해 다음에 열 때 새 주문이 보인다. */
const VIRTUAL_ORDERS_LIST_QUERY_KEY = [...VIRTUAL_ORDERS_QUERY_KEY, 'list'] as const;

export interface VirtualOrdersState {
  /** 받은 쪽을 이어 붙인 목록. 서버 순서(최신순) 그대로다. */
  orders: readonly VirtualOrder[];
  isLoading: boolean;
  /** 받은 목록이 없을 때의 조회 실패. 목록을 받은 뒤의 실패(더 보기·다시 조회)는 여기에 넣지 않는다. */
  error: LoadError | undefined;
  /** 첫 쪽 다시 시도. */
  retry: () => void;
  hasMore: boolean;
  isLoadingMore: boolean;
  /** 더 보기 실패. 받은 목록은 그대로 두고 목록 아래에 안내만 보인다. */
  loadMoreError: LoadError | undefined;
  loadMore: () => void;
}

/**
 * SCR-011 주문 내역(GET /virtual-orders, ROC-40). cursor로 20건씩 이어 받는다.
 * 첫 쪽은 화면을 열 때마다 다시 조회한다(기본 staleTime 0). 방금 한 주문을 바로 보이게 하려는 것이고,
 * 주문을 만든 직후의 무효화는 따로 한다.
 */
export function useVirtualOrders(): VirtualOrdersState {
  const query = useInfiniteQuery<
    VirtualOrderPage,
    ApiError,
    { pages: VirtualOrderPage[] },
    typeof VIRTUAL_ORDERS_LIST_QUERY_KEY,
    string | null
  >({
    queryKey: VIRTUAL_ORDERS_LIST_QUERY_KEY,
    queryFn: ({ pageParam }) => getVirtualOrdersPage({ ...(pageParam && { cursor: pageParam }) }),
    // 첫 쪽은 cursor 없이 부른다. nextCursor가 null이면 다음 쪽이 없다.
    initialPageParam: null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });

  // MyPage의 목록 자식이 의존하므로 받은 데이터가 같으면 같은 배열을 쓴다.
  const orders = useMemo(() => query.data?.pages.flatMap((page) => page.items) ?? [], [query.data]);

  return {
    orders,
    isLoading: query.isPending,
    error: query.data ? undefined : toLoadError(query.error),
    retry: () => void query.refetch(),
    hasMore: query.hasNextPage,
    isLoadingMore: query.isFetchingNextPage,
    loadMoreError: query.isFetchNextPageError ? toLoadError(query.error) : undefined,
    loadMore: () => void query.fetchNextPage(),
  };
}
