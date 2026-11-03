import type { ReviewStatusFilter } from './ReviewListPage';

/*
 * 운영자 진열 심사 조회 쿼리 키(ROC-51). 승인·반려 뒤 목록·건수를 한 번에 무효화하려고 같은 뿌리 아래 둔다.
 * 로그아웃·만료하면 clearQueriesOnSignOut이 다른 캐시와 함께 비운다.
 */
export const PRODUCT_REVIEWS_QUERY_ROOT = ['operator', 'product-reviews'] as const;

/** 상태 필터별 목록. 무효화할 때는 REVIEW_LIST_QUERY_ROOT로 모든 필터를 고른다. */
export const REVIEW_LIST_QUERY_ROOT = [...PRODUCT_REVIEWS_QUERY_ROOT, 'list'] as const;

export function reviewListQueryKey(statusFilter: ReviewStatusFilter) {
  return [...REVIEW_LIST_QUERY_ROOT, statusFilter] as const;
}

export const REVIEW_COUNTS_QUERY_KEY = [...PRODUCT_REVIEWS_QUERY_ROOT, 'counts'] as const;

export function reviewDetailQueryKey(productReviewId: string) {
  return [...PRODUCT_REVIEWS_QUERY_ROOT, 'detail', productReviewId] as const;
}

/** 분류 이름(GET /categories). 상세의 분류 경로를 만들 때 쓴다. */
export const CATEGORIES_QUERY_KEY = ['categories'] as const;
