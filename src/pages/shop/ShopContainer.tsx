import { useInfiniteQuery } from '@tanstack/react-query';
import { getProducts } from '../../api/products';
import { toLoadError } from '../../components/shop/loadError';
import { ShopPage } from './ShopPage';

/** 장보기 목록 쿼리 키. 로그아웃하면 clearQueriesOnSignOut이 다른 캐시와 함께 비운다. */
const PRODUCT_LIST_QUERY_KEY = ['products', 'list'] as const;

/**
 * SCR-006 장보기 조회 연동(ROC-32). GET /products를 cursor로 이어 받아 ShopPage에 넘긴다.
 * size는 보내지 않고 서버 기본값(20)을 쓴다. 전체 상품 수는 응답에 없어 넘기지 않는다.
 * 분류 칩(GET /categories는 백엔드에 없음)·검색은 ROC-35·36, 노출(impression) 이벤트는 ROC-76.
 */
export function ShopContainer() {
  const query = useInfiniteQuery({
    queryKey: PRODUCT_LIST_QUERY_KEY,
    queryFn: ({ pageParam }) => getProducts(pageParam ? { cursor: pageParam } : {}),
    // 첫 페이지는 cursor 없이 부른다. nextCursor가 null이면 다음 페이지가 없다.
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });

  const products = query.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <ShopPage
      products={products}
      isLoading={query.isPending}
      error={toLoadError(query.error)}
      // 첫 페이지 실패는 처음부터, 더 보기 실패는 받아 둔 페이지까지 다시 받아 목록으로 돌아간다.
      onRetry={() => void query.refetch()}
      hasMore={query.hasNextPage}
      isLoadingMore={query.isFetchingNextPage}
      onLoadMore={() => void query.fetchNextPage()}
    />
  );
}
