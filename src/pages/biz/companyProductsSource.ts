import { toApiError } from '../../api/apiError';
import { getAllCompanyProducts, hideCompanyProduct } from '../../api/companyProducts';
import { getAllProductDrafts, getProductDraft } from '../../api/productDrafts';
import { mapWithConcurrency } from '../../utils/mapWithConcurrency';
import { toHideFailure } from './companyProductErrors';
import { joinCompanyProductRows } from './companyProductRows';
import type {
  CompanyProductRow,
  HideProductOutcome,
  ProductDraftListItem,
  ProductDraftReview,
} from './companyProductTypes';

/**
 * 기업 상품·진열 요청 관리(SCR-016) 데이터 출처. 화면 연결(CompanyProductsContainer)은 이 모양만 안다.
 * - load: 등록 건 목록(GET /product-drafts, 끝까지)·자사 상품 목록(GET /company/products, 끝까지)·반려·승인 대기 건의 최신 심사를 이어 한 줄씩 만든다.
 * - hide: PATCH /company/products/{productId}. 이미 내린 상품도 성공이다(멱등). 실패는 코드별 안내로 돌려준다.
 */
export interface CompanyProductsSource {
  load: (signal?: AbortSignal) => Promise<CompanyProductRow[]>;
  hide: (productId: string) => Promise<HideProductOutcome>;
}

/**
 * 최신 심사를 받는 상세(GET /product-drafts/{id})를 동시에 부르는 수.
 * 목록 응답에는 요청일·반려 사유가 없어 이 두 상태만 상세로 채운다(문서에 결정이 없어 정한 기본안).
 * 한 기업의 반려·대기 건은 많지 않지만 한꺼번에 수십 건을 몰아 부르지 않게 나눠 부른다.
 */
export const REVIEW_DETAIL_CONCURRENCY = 4;

/** 요청일·반려 사유가 필요한 상태. 승인·요청 전 건은 상세를 부르지 않는다. */
function needsLatestReview(draft: ProductDraftListItem): boolean {
  return draft.status === 'rejected' || draft.status === 'pending';
}

/**
 * 한 건의 최신 심사(reviews[0])를 받는다. 이 한 건을 못 받아도 목록 전체를 실패시키지 않는다:
 * 그 줄은 사유 없이(반려 안내 문구) 수정 시각을 요청일로 보이고, 사유는 수정 화면(SCR-022)이 상세를 따로 받아 보인다.
 * 화면을 떠나 취소된 경우만 그대로 던진다.
 */
async function loadLatestReview(
  draft: ProductDraftListItem,
  signal?: AbortSignal,
): Promise<ProductDraftReview | undefined> {
  try {
    const detail = await getProductDraft(draft.id, signal);
    return detail.reviews[0];
  } catch (error) {
    signal?.throwIfAborted();
    const { status, code } = toApiError(error);
    console.warn('[company-products] 등록 건의 최신 심사를 받지 못했습니다.', {
      draftId: draft.id,
      status,
      code,
    });
    return undefined;
  }
}

/** 상품 관리 목록의 한 줄들을 만든다. 등록 건·자사 상품 목록 중 하나라도 받지 못하면 실패한다(일부만 보이지 않는다). */
export async function loadCompanyProductRows(signal?: AbortSignal): Promise<CompanyProductRow[]> {
  const [drafts, products] = await Promise.all([
    getAllProductDrafts(signal),
    getAllCompanyProducts(signal),
  ]);
  const targets = drafts.filter(needsLatestReview);
  const reviews = await mapWithConcurrency(targets, REVIEW_DETAIL_CONCURRENCY, (draft) =>
    loadLatestReview(draft, signal),
  );
  const latestReviews: Record<string, ProductDraftReview | undefined> = {};
  targets.forEach((draft, index) => {
    latestReviews[draft.id] = reviews[index];
  });
  return joinCompanyProductRows({ drafts, products, latestReviews });
}

export const apiCompanyProductsSource: CompanyProductsSource = {
  load: loadCompanyProductRows,
  async hide(productId) {
    try {
      await hideCompanyProduct(productId);
      return { status: 'hidden' };
    } catch (error) {
      return { status: 'failed', error: toHideFailure(error) };
    }
  },
};
