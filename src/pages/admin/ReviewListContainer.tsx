import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { toApiError } from '../../api/apiError';
import { getProductReviewCounts, getProductReviews } from '../../api/productReviews';
import { toLoadError } from '../../components/shop/loadError';
import { REVIEW_COUNTS_QUERY_KEY, reviewListQueryKey } from './reviewQueryKeys';
import { ReviewListPage, type ReviewStatusFilter } from './ReviewListPage';

/** 상세에서 승인·반려하고 돌아올 때 넘기는 라우터 상태. */
export interface ReviewListLocationState {
  toast?: string;
}

/** 요청 더 보기가 실패했을 때 알림. Figma·문서에 문구가 없어 정했다. */
export const LOAD_MORE_FAILED_MESSAGE = '요청을 더 불러오지 못했어요. 다시 눌러 주세요.';

function readToast(state: unknown): string | undefined {
  if (typeof state !== 'object' || state === null || !('toast' in state)) return undefined;
  return typeof state.toast === 'string' ? state.toast : undefined;
}

/**
 * SCR-025 진열 요청 목록 연동(ROC-51). GET /operator/product-reviews를 상태 필터·cursor로 이어 받고,
 * 상태별 건수는 GET …/counts로 따로 받는다. size는 보내지 않고 서버 기본값(20)을 쓴다.
 * 건수 조회가 실패하거나 불러오는 중이면 건수 카드만 빼고 목록은 그대로 보인다.
 */
export function ReviewListContainer() {
  const [statusFilter, setStatusFilter] = useState<ReviewStatusFilter>('all');
  const location = useLocation();
  const navigate = useNavigate();
  // 알림 자리는 하나다. 라우터 상태 알림(승인·반려 뒤)과 더 보기 실패 안내가 겹치면 더 늦게 생긴 실패 안내를 보인다.
  // id는 실패가 이어질 때마다 올라가 알림 시간을 다시 세게 한다.
  const [loadMoreFailure, setLoadMoreFailure] = useState<{ id: number } | null>(null);
  const routerToast = readToast(location.state);

  const listQuery = useInfiniteQuery({
    queryKey: reviewListQueryKey(statusFilter),
    queryFn: ({ pageParam }) =>
      getProductReviews({
        // '전체'면 status를 보내지 않는다.
        ...(statusFilter !== 'all' && { status: statusFilter }),
        ...(pageParam && { cursor: pageParam }),
      }),
    // 첫 페이지는 cursor 없이 부른다. nextCursor가 null이면 다음 페이지가 없다.
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
  const countsQuery = useQuery({
    queryKey: REVIEW_COUNTS_QUERY_KEY,
    queryFn: getProductReviewCounts,
  });

  const items = listQuery.data?.pages.flatMap((page) => page.items);
  // 화면 전체 오류는 받은 목록이 없을 때만 보인다. 더 보기·다시 조회가 실패해도 받은 목록은 그대로 둔다.
  const error = listQuery.data ? undefined : toLoadError(listQuery.error);

  function handleLoadMore() {
    // 실패하면 다음 페이지가 그대로 남아 '요청 더 보기' 버튼이 다시 보이고, 누르면 다시 부른다.
    // 목록 아래 오류 자리가 없어(Figma 없음) 기존 Toast로 알리고, 진단용으로 코드도 남긴다.
    void listQuery.fetchNextPage().then((result) => {
      if (result.isFetchNextPageError) {
        setLoadMoreFailure((previous) => ({ id: (previous?.id ?? 0) + 1 }));
        console.warn(
          '[admin] 다음 진열 요청 목록을 불러오지 못했습니다.',
          toApiError(result.error).code,
        );
      }
    });
  }

  function handleToastClose() {
    setLoadMoreFailure(null);
    // 새로 고침·뒤로 가기 때 알림이 다시 뜨지 않게 라우터 상태를 비운다. 실패 안내에 가려진 알림도 함께 지운다.
    if (routerToast) void navigate(location.pathname, { replace: true, state: null });
  }

  return (
    <ReviewListPage
      counts={countsQuery.data}
      items={items}
      statusFilter={statusFilter}
      onStatusFilterChange={setStatusFilter}
      isLoading={listQuery.isPending}
      error={error}
      onRetry={() => void listQuery.refetch()}
      hasMore={listQuery.hasNextPage}
      isLoadingMore={listQuery.isFetchingNextPage}
      onLoadMore={handleLoadMore}
      toastMessage={loadMoreFailure ? LOAD_MORE_FAILED_MESSAGE : routerToast}
      toastKey={loadMoreFailure ? `load-more-failed-${loadMoreFailure.id}` : 'router'}
      toastShowIcon={!loadMoreFailure}
      onToastClose={handleToastClose}
    />
  );
}
