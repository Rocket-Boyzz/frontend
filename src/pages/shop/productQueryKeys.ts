import type { ShopSearch } from '../../components/shop/productPaths';

/**
 * 장보기 조회 쿼리 키(검색 조건별). 분류·검색어가 바뀌면 다른 키라 새로 조회한다.
 * 로그아웃·만료하면 clearQueriesOnSignOut이 다른 캐시와 함께 비운다.
 */
export function productListQueryKey({ categoryId, keyword }: ShopSearch) {
  return ['products', 'list', { categoryId, keyword }] as const;
}

export function productDetailQueryKey(productId: string) {
  return ['products', 'detail', productId] as const;
}

/** 홈 섹션 하나의 상품 조회 쿼리 키(분류별). */
export function homeSectionQueryKey(categoryId: number) {
  return ['products', 'home', categoryId] as const;
}
