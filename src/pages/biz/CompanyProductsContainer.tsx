import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '../../api/apiError';
import { COMPANY_ACCOUNT_SUSPENDED_CODE } from '../../api/companyProducts';
import { toLoadError } from '../../components/shop/loadError';
import { CompanyProductsPage } from './CompanyProductsPage';
import {
  COMPANY_PRODUCT_ROWS_QUERY_KEY,
  invalidateCompanyProductLists,
} from './companyProductQueries';
import { countCompanyProducts } from './companyProductRows';
import { apiCompanyProductsSource, type CompanyProductsSource } from './companyProductsSource';
import type { HideProductOutcome } from './companyProductTypes';

export interface CompanyProductsContainerProps {
  /** 목록 조회·내리기. 기본은 실제 API(companyProductsSource.ts)다. 테스트·미리보기만 바꿔 넣는다. */
  source?: CompanyProductsSource;
}

/** 정지 기업의 403은 다시 보내도 같아 다시 시도 버튼을 두지 않는다(api/companyProducts.ts). */
function isNotRetryable(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.status === 403 &&
    error.code === COMPANY_ACCOUNT_SUSPENDED_CODE
  );
}

/**
 * 기업 관리자 페이지의 상품·진열 요청 탭(SCR-016) 연결(ROC-47 화면, ROC-48 연동).
 * - 목록: 등록 건(GET /product-drafts)·자사 상품(GET /company/products)을 끝까지 받고, 반려·승인 대기 건의 최신 심사로 요청일·반려 사유를 채운다.
 * - 상태별 건수: 기업용 건수 API가 없어 끝까지 받은 목록에서 센다.
 * - 진열 중단(PATCH /company/products/{id}): 성공하면 상품 관리 목록과 대시보드 상품 목록을 다시 받는다. 실패 사유는 모달에 보인다.
 * 이미 받은 목록이 있으면 다시 받는 데 실패해도 오류 화면으로 바꾸지 않고, 목록 위에 작은 안내만 보인다.
 */
export function CompanyProductsContainer({
  source = apiCompanyProductsSource,
}: CompanyProductsContainerProps) {
  const queryClient = useQueryClient();
  const listQuery = useQuery({
    queryKey: COMPANY_PRODUCT_ROWS_QUERY_KEY,
    queryFn: ({ signal }) => source.load(signal),
  });
  const rows = listQuery.data;
  const canRetry = !isNotRetryable(listQuery.error);

  async function handleHide(productId: string): Promise<HideProductOutcome> {
    const outcome = await source.hide(productId);
    if (outcome.status === 'hidden') await invalidateCompanyProductLists(queryClient);
    return outcome;
  }

  return (
    <CompanyProductsPage
      rows={rows}
      counts={rows && countCompanyProducts(rows)}
      isLoading={listQuery.isPending}
      // 전체 오류는 받은 목록이 없을 때만 보인다. 받아 둔 목록이 있으면(진열 중단 뒤 다시 받기 실패 등) 그대로 둔다.
      error={rows || !listQuery.isError ? undefined : toLoadError(listQuery.error)}
      refreshError={rows && listQuery.isError ? (toLoadError(listQuery.error) ?? {}) : undefined}
      onRetry={canRetry ? () => void listQuery.refetch() : undefined}
      onHide={handleHide}
    />
  );
}
