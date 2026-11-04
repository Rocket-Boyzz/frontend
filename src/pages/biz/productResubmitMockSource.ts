import { ApiError } from '../../api/apiError';
import type { ProductCheck } from '../../api/productCheck';
import { MOCK_PRODUCT_DRAFTS, MOCK_REJECTED_DRAFT_DETAIL } from './companyProductMocks';
import type { ProductDraftDetail } from './companyProductTypes';
import type { ProductDraftInput } from './productCreateTypes';

/**
 * 반려 상품 재요청(SCR-022) 데이터 출처. 지금은 목이고, 연동(ROC-48)에서 같은 모양의 API 호출로 바꾼다.
 * - loadDetail: GET /product-drafts/{id}. 없으면(404 DRAFT_NOT_FOUND) null이다.
 * - saveRevision: POST /product-drafts/{id}/revisions(api/productDrafts.ts saveProductRevision). 실패하면 ApiError를 던진다.
 * - submit: POST /product-drafts/{id}/submit. api/productSubmitAttempts.ts의 submit이 Idempotency-Key를 정한다. 실패하면 ApiError를 던진다.
 * - resetSubmitKey: 새 수정본을 저장한 뒤 이전 키를 버린다(submitAttempts.reset).
 */
export interface ProductResubmitSource {
  loadDetail: (productDraftId: string) => Promise<ProductDraftDetail | null>;
  saveRevision: (
    productDraftId: string,
    draft: ProductDraftInput,
  ) => Promise<{ productCheck: ProductCheck | null }>;
  submit: (productDraftId: string) => Promise<void>;
  resetSubmitKey: (productDraftId: string) => void;
}

const MOCK_REVISION_SAVED_AT = new Set<string>();

export function resetMockProductResubmit(): void {
  MOCK_REVISION_SAVED_AT.clear();
}

/** 등록 건 목록(목)에 있는 건은 상세를 만들어 준다. 반려가 아닌 건은 수정본·심사만 간단히 둔다. */
function detailOf(productDraftId: string): ProductDraftDetail | null {
  if (productDraftId === MOCK_REJECTED_DRAFT_DETAIL.id) return MOCK_REJECTED_DRAFT_DETAIL;
  const item = MOCK_PRODUCT_DRAFTS.find((draft) => draft.id === productDraftId);
  if (!item) return null;
  return {
    id: item.id,
    entryPath: item.entryPath,
    status: item.status,
    productId: item.productId,
    latestRevision: null,
    reviews: [],
    updatedAt: item.updatedAt,
  };
}

export const mockProductResubmitSource: ProductResubmitSource = {
  loadDetail: (productDraftId) => Promise.resolve(detailOf(productDraftId)),
  saveRevision: (productDraftId) => {
    MOCK_REVISION_SAVED_AT.add(productDraftId);
    return Promise.resolve({
      productCheck: { result: 'pass', hits: [], checkedAt: new Date().toISOString() },
    });
  },
  submit: (productDraftId) => {
    // 반려된 수정본 그대로는 보낼 수 없다(backend ADR product-review-reject-resubmit). 새 수정본을 저장했을 때만 접수된다.
    if (!MOCK_REVISION_SAVED_AT.delete(productDraftId)) {
      return Promise.reject(new ApiError({ status: 409, code: 'CONFLICT', message: '' }));
    }
    return Promise.resolve();
  },
  resetSubmitKey: () => {},
};
