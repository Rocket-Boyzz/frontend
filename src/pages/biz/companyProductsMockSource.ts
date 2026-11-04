import {
  MOCK_COMPANY_PRODUCT_LIST,
  MOCK_LATEST_REVIEWS,
  MOCK_PRODUCT_DRAFTS,
} from './companyProductMocks';
import { joinCompanyProductRows } from './companyProductRows';
import type {
  CompanyProductListItem,
  CompanyProductRow,
  HideProductOutcome,
} from './companyProductTypes';

/**
 * 기업 상품·진열 요청 관리(SCR-016) 데이터 출처. 지금은 목이고, 연동(ROC-48)에서 같은 모양의 API 호출로 바꾼다.
 * - load: GET /product-drafts·GET /company/products·등록 건별 최신 심사를 이어 한 줄씩 만든다(joinCompanyProductRows).
 * - hide: PATCH /company/products/{productId}(api/companyProducts.ts hideCompanyProduct). 이미 내린 상품도 성공이다(멱등).
 */
export interface CompanyProductsSource {
  load: () => Promise<CompanyProductRow[]>;
  hide: (productId: string) => Promise<HideProductOutcome>;
}

/** 목 서버의 현재 상품 상태. 내리기가 여기를 바꾼다. 테스트가 처음 상태로 되돌린다. */
let products: CompanyProductListItem[] = [...MOCK_COMPANY_PRODUCT_LIST];

export function resetMockCompanyProducts(): void {
  products = [...MOCK_COMPANY_PRODUCT_LIST];
}

export const mockCompanyProductsSource: CompanyProductsSource = {
  load: () =>
    Promise.resolve(
      joinCompanyProductRows({
        drafts: MOCK_PRODUCT_DRAFTS,
        products,
        latestReviews: MOCK_LATEST_REVIEWS,
      }),
    ),
  hide: (productId) => {
    const target = products.find((item) => item.id === productId);
    if (!target) {
      return Promise.resolve({
        status: 'failed',
        error: { message: '상품을 찾을 수 없어요.', requestId: 'req_mock_not_found' },
      });
    }
    if (target.status === 'listed') {
      products = products.map((item) =>
        item.id === productId
          ? { ...item, status: 'hidden', hiddenAt: new Date().toISOString() }
          : item,
      );
    }
    return Promise.resolve({ status: 'hidden' });
  },
};
