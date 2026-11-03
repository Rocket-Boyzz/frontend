/** 카테고리 전체 목록(GET /categories) 조회 캐시 키. */
export const categoriesQueryKey = ['categories'] as const;

/** 세부 카테고리 하나의 가격 참고(GET /categories/{id}/price-stats) 조회 캐시 키. */
export function categoryPriceStatsQueryKey(categoryId: number) {
  return ['categories', categoryId, 'price-stats'] as const;
}
