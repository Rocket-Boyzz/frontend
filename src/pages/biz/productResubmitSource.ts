import { toApiError } from '../../api/apiError';
import type { ProductCheck } from '../../api/productCheck';
import { getProductDraft, saveProductRevision } from '../../api/productDrafts';
import { createSubmitAttempts } from '../../api/productSubmitAttempts';
import type { ProductDraftDetail } from './companyProductTypes';
import { DRAFT_NOT_FOUND_CODE } from './productDraftErrors';
import type { ProductDraftInput } from './productCreateTypes';

/**
 * 반려 상품 재요청(SCR-022) 데이터 출처. 화면 연결(ProductResubmitContainer)은 이 모양만 안다.
 * - loadDetail: GET /product-drafts/{id}. 없으면(404 DRAFT_NOT_FOUND) null이다. 그 밖의 실패는 ApiError를 던진다.
 * - saveRevision: POST /product-drafts/{id}/revisions(api/productDrafts.ts saveProductRevision). 실패하면 ApiError를 던진다.
 * - submit: POST /product-drafts/{id}/submit. api/productSubmitAttempts.ts의 submit이 Idempotency-Key를 정한다. 실패하면 ApiError를 던진다.
 * - resetSubmitKey: 새 수정본을 저장한 뒤 남은 키를 버린다(submitAttempts.reset).
 */
export interface ProductResubmitSource {
  loadDetail: (productDraftId: string, signal?: AbortSignal) => Promise<ProductDraftDetail | null>;
  saveRevision: (
    productDraftId: string,
    draft: ProductDraftInput,
  ) => Promise<{ productCheck: ProductCheck | null }>;
  submit: (productDraftId: string) => Promise<void>;
  resetSubmitKey: (productDraftId: string) => void;
}

/**
 * 실제 API로 만든 출처. 진열 요청 키(Idempotency-Key)를 등록 건별로 기억하므로 화면 하나에 하나씩 만들어 쓴다
 * (frontend ADR 2026-11-04-product-submit-idempotency-key: 결과를 모를 때만 같은 키, 201·4xx 뒤와 수정본 저장 뒤에는 새 키).
 */
export function createApiProductResubmitSource(): ProductResubmitSource {
  const submitAttempts = createSubmitAttempts();
  return {
    async loadDetail(productDraftId, signal) {
      try {
        return await getProductDraft(productDraftId, signal);
      } catch (error) {
        if (toApiError(error).code === DRAFT_NOT_FOUND_CODE) return null;
        throw error;
      }
    },
    async saveRevision(productDraftId, draft) {
      const saved = await saveProductRevision(productDraftId, draft);
      return { productCheck: saved.productCheck };
    },
    async submit(productDraftId) {
      await submitAttempts.submit(productDraftId);
    },
    resetSubmitKey: submitAttempts.reset,
  };
}
