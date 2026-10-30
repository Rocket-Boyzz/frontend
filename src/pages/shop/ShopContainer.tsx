import { useInfiniteQuery } from '@tanstack/react-query';
import { toApiError } from '../../api/apiError';
import { getProducts } from '../../api/products';
import { toLoadError } from '../../components/shop/loadError';
import { PRODUCT_LIST_QUERY_KEY } from './productQueryKeys';
import { ShopPage } from './ShopPage';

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
  // 화면 전체 오류는 받은 목록이 없을 때만 보인다. 더 보기·다시 조회(창 포커스 등)가 실패해도 받은 목록은 그대로 둔다.
  const error = query.data ? undefined : toLoadError(query.error);

  function handleLoadMore() {
    // 실패하면 다음 페이지가 그대로 남아 '상품 더 보기' 버튼이 다시 보이고, 누르면 다시 부른다.
    // ShopPage에 목록 아래 오류 자리가 없어 실패 사실은 코드만 남긴다.
    void query.fetchNextPage().then((result) => {
      if (result.isFetchNextPageError) {
        console.warn('[shop] 다음 상품 목록을 불러오지 못했습니다.', toApiError(result.error).code);
      }
    });
  }

  return (
    <ShopPage
      products={products}
      isLoading={query.isPending}
      error={error}
      onRetry={() => void query.refetch()}
      hasMore={query.hasNextPage}
      isLoadingMore={query.isFetchingNextPage}
      onLoadMore={handleLoadMore}
    />
  );
}
