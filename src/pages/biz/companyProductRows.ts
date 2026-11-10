import { formatReviewDay } from '../admin/reviewFormat';
import type {
  CompanyProductCounts,
  CompanyProductListItem,
  CompanyProductRow,
  ProductDraftListItem,
  ProductDraftReview,
} from './companyProductTypes';

/** 상품명이 없는 등록 건(수정본이 없는 요청 전 건)의 이름. */
export const UNNAMED_PRODUCT_NAME = '이름 없는 상품';

const REJECTED_WITHOUT_REASON_NOTE = '반려된 요청이에요. 사유를 확인하고 고쳐 주세요.';

/**
 * 행에서 누를 수 있는 행동. 이 밖의 행동은 보이지 않는다.
 * - continue: 요청 전 → 상품 등록 도우미에서 이어서 작성
 * - resubmit: 반려 → 수정·재요청(SCR-022)
 * - hide: 진열 중 → 진열 중단(내리기, FR-048)
 * - dashboard: 진열 중·진열 중단 → 수요 검증 대시보드
 */
export type RowAction = 'continue' | 'resubmit' | 'hide' | 'dashboard';

export interface JoinCompanyProductRowsInput {
  /** GET /product-drafts items. 서버가 정한 순서를 그대로 쓴다. */
  drafts: readonly ProductDraftListItem[];
  /** GET /company/products items. 등록 건과 productDraftId로 잇는다. */
  products: readonly CompanyProductListItem[];
  /** 등록 건 id별 최신 심사(GET /product-drafts/{id} reviews[0]). 목록 응답에는 요청일·반려 사유가 없어 따로 받는다. */
  latestReviews: Readonly<Record<string, ProductDraftReview | undefined>>;
}

/** 등록 건 목록과 진열 상품 목록을 등록 건 id로 이어 목록 한 줄씩 만든다. */
export function joinCompanyProductRows({
  drafts,
  products,
  latestReviews,
}: JoinCompanyProductRowsInput): CompanyProductRow[] {
  const productByDraftId = new Map(products.map((item) => [item.productDraftId, item]));

  return drafts.map((draft) => {
    const product = productByDraftId.get(draft.id);
    const review = latestReviews[draft.id];
    const isRejected = draft.status === 'rejected';
    return {
      draftId: draft.id,
      name: draft.name ?? UNNAMED_PRODUCT_NAME,
      price: draft.price,
      categoryPath: product?.categoryPath ?? null,
      status: draft.status,
      // 요청 전에는 요청일이 없다. 심사 정보를 받지 못한 요청은 등록 건의 수정 시각으로 대신한다.
      requestedAt: draft.status === 'draft' ? null : (review?.submittedAt ?? draft.updatedAt),
      rejectionReason: isRejected ? (review?.reason ?? null) : null,
      productId: draft.productId,
      display: product?.status ?? null,
      listedAt: product?.listedAt ?? null,
      hiddenAt: product?.hiddenAt ?? null,
    };
  });
}

/** 상태별 건수 카드. 진열 중은 내리지 않은 상품만 센다. */
export function countCompanyProducts(rows: readonly CompanyProductRow[]): CompanyProductCounts {
  const counts: CompanyProductCounts = { pending: 0, listed: 0, rejected: 0, draft: 0 };
  for (const row of rows) {
    if (row.status === 'pending') counts.pending += 1;
    else if (row.status === 'rejected') counts.rejected += 1;
    else if (row.status === 'draft') counts.draft += 1;
    else if (row.display === 'listed') counts.listed += 1;
  }
  return counts;
}

/**
 * 요청·진열 상태에서 허용된 행동(BR-018, backend ADR listed-product-edit-lock·product-review-reject-resubmit·product-hide).
 * - 승인 대기: 심사 중에는 고칠 수 없다(REVIEW_ALREADY_PENDING). Figma의 "요청 내용 보기"는 이동할 화면이 없어 아직 두지 않는다.
 * - 진열 중: 수정은 없다(진열 중 수정·재심사는 MVP 제외, Figma의 "수정 요청"은 구현하지 않는다). 내리기와 대시보드만 있다.
 * - 내린 상품: 다시 진열하는 경로가 없고 등록 건도 승인으로 남아 고칠 수 없다. 대시보드만 있다.
 */
export function rowActions(row: CompanyProductRow): RowAction[] {
  switch (row.status) {
    case 'draft':
      return ['continue'];
    case 'rejected':
      return ['resubmit'];
    case 'approved':
      if (row.display === 'listed') return ['hide', 'dashboard'];
      if (row.display === 'hidden') return ['dashboard'];
      return [];
    case 'pending':
      return [];
  }
}

/** 진열 상태 배지 아래 안내 문구(Figma Product Row 48:149). 진열 중단은 Figma에 없어 같은 말투로 정했다. */
export function statusNoteOf(row: CompanyProductRow): string {
  switch (row.status) {
    case 'draft':
      return '임시 저장 · 진열 요청 전';
    case 'pending':
      return '운영자 검토 중';
    case 'rejected':
      return row.rejectionReason
        ? `반려 사유: ${row.rejectionReason}`
        : REJECTED_WITHOUT_REASON_NOTE;
    case 'approved':
      if (row.display === 'listed' && row.listedAt) {
        return `${formatReviewDay(row.listedAt)} 진열 시작 · 반응 수집 중`;
      }
      if (row.display === 'hidden' && row.hiddenAt) {
        return `${formatReviewDay(row.hiddenAt)} 진열 중단 · 모은 반응은 대시보드에서 볼 수 있어요`;
      }
      return '';
  }
}
