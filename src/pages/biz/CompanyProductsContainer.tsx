import { useQuery } from '@tanstack/react-query';
import { toLoadError } from '../../components/shop/loadError';
import { CompanyProductsPage } from './CompanyProductsPage';
import { type CompanyProductsSource, mockCompanyProductsSource } from './companyProductsMockSource';
import { countCompanyProducts } from './companyProductRows';
import type { HideProductOutcome } from './companyProductTypes';

const COMPANY_PRODUCTS_QUERY_KEY = ['company-products', 'mock'] as const;

export interface CompanyProductsContainerProps {
  /** 목록 조회·내리기. 기본은 목(ROC-47). ROC-48에서 실제 API로 바꾼다. */
  source?: CompanyProductsSource;
}

/**
 * 기업 관리자 페이지의 상품·진열 요청 탭(SCR-016) 연결. 데이터는 아직 목이다(ROC-47, 연동 ROC-48).
 * 상태별 건수는 기업용 건수 API가 없어 받은 목록에서 센다. 목록이 여러 쪽이 되면 지금 값은 맞지 않다.
 * 진열 중단에 성공하면 목록을 다시 받아 진열 상태를 맞춘다.
 */
export function CompanyProductsContainer({
  source = mockCompanyProductsSource,
}: CompanyProductsContainerProps) {
  const listQuery = useQuery({
    queryKey: COMPANY_PRODUCTS_QUERY_KEY,
    queryFn: source.load,
    // 목은 화면에 들어올 때마다 새로 받아 내리기 결과가 그대로 보이게 한다.
    gcTime: 0,
  });
  const rows = listQuery.data;

  async function handleHide(productId: string): Promise<HideProductOutcome> {
    const outcome = await source.hide(productId);
    if (outcome.status === 'hidden') await listQuery.refetch();
    return outcome;
  }

  return (
    <CompanyProductsPage
      rows={rows}
      counts={rows && countCompanyProducts(rows)}
      isLoading={listQuery.isPending}
      error={listQuery.isError ? toLoadError(listQuery.error) : undefined}
      onRetry={() => void listQuery.refetch()}
      onHide={handleHide}
    />
  );
}
