import type { QueryClient } from '@tanstack/react-query';
import { COMPANY_PRODUCTS_QUERY_KEY } from '../dashboard/useCompanyProducts';

/**
 * 기업 상품·진열 요청 관리 목록(SCR-016) 조회 키. 등록 건 목록·자사 상품 목록·최신 심사를 이은 한 줄들이 담긴다.
 * 수요 검증 대시보드의 상품 목록(COMPANY_PRODUCTS_QUERY_KEY = ['company', 'products', 'list'])과는 내용이 달라 따로 둔다.
 */
export const COMPANY_PRODUCT_ROWS_QUERY_KEY = ['company', 'product-rows'] as const;

/** 등록 건 하나(SCR-022 재요청 화면)의 상세 조회 키. */
export function productDraftQueryKey(productDraftId: string) {
  return ['product-drafts', productDraftId] as const;
}

/**
 * 진열 상태나 요청 상태가 바뀐 뒤 상품 관리 목록과 대시보드 상품 목록을 다시 받게 한다.
 * - 진열 중단(내리기): 두 목록 모두 상태가 바뀐다(대시보드 상품 선택 칸의 진열 상태).
 * - 재요청 성공: 상품 관리 목록의 상태가 승인 대기로 바뀐다. 대시보드 목록은 진열 상품만 있어 영향이 없지만 함께 표시해 둬도 해가 없다.
 * 화면에 떠 있는 목록은 바로 다시 받고, 떠 있지 않은 목록은 다음에 열 때 다시 받는다.
 */
export function invalidateCompanyProductLists(queryClient: QueryClient): Promise<unknown> {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: COMPANY_PRODUCT_ROWS_QUERY_KEY }),
    queryClient.invalidateQueries({ queryKey: COMPANY_PRODUCTS_QUERY_KEY, exact: true }),
  ]);
}
