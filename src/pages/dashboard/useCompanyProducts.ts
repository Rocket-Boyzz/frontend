import { useQuery } from '@tanstack/react-query';
import { getAllCompanyProducts } from '../../api/companyProducts';

/**
 * 자사 상품 목록 조회 키. 수요 검증 대시보드와 AI 인사이트 탭이 같은 키를 써서 같은 결과를 공유한다
 * (탭을 오가도 목록을 다시 기다리지 않고, 받아 둔 목록이 있으면 먼저 보이고 뒤에서 새로 받는다).
 * 지표 조회 키(['company', 'products', 상품 id, 'metrics', …])와 앞부분이 같아, ['company', 'products']로 한꺼번에 무효화할 수 있다.
 */
export const COMPANY_PRODUCTS_QUERY_KEY = ['company', 'products', 'list'] as const;

/**
 * 자사 상품 목록(GET /company/products, ROC-54). 진열 중·내린 상품이 함께 오고(FR-048, 내린 상품도 지표를 볼 수 있다)
 * 최근 진열한 상품이 먼저다. 모든 쪽을 이어 받아 선택 칸에 다 담는다(api/companyProducts.ts getAllCompanyProducts).
 * 다시 받기에 실패해도 받아 둔 목록은 그대로 남는다(query.data).
 */
export function useCompanyProducts() {
  return useQuery({
    queryKey: COMPANY_PRODUCTS_QUERY_KEY,
    queryFn: ({ signal }) => getAllCompanyProducts(signal),
  });
}
