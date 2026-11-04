/** 장보기 조회 쿼리 키. 로그아웃·만료하면 clearQueriesOnSignOut이 다른 캐시와 함께 비운다. */
export const PRODUCT_LIST_QUERY_KEY = ['products', 'list'] as const;

export function productDetailQueryKey(productId: string) {
  return ['products', 'detail', productId] as const;
}

/** 홈 섹션 하나의 상품 조회 쿼리 키(분류별). */
export function homeSectionQueryKey(categoryId: number) {
  return ['products', 'home', categoryId] as const;
}
