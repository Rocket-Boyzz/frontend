import type { ProductCheck } from '../../api/productCheck';

/*
 * 운영자 진열 심사(SCR-025·026) 응답 모양. backend origin/develop의 실제 응답(OperatorProductReviewController,
 * ROC-114·130·176 확정 ADR)을 옮겼다. 조회·승인·반려는 api/productReviews.ts(ROC-51)가 이 모양으로 받는다.
 */

/** 심사 상태. pending 승인 대기 · approved 승인(진열) · rejected 반려 */
export type ReviewStatus = 'pending' | 'approved' | 'rejected';

export interface CompanySummary {
  id: string;
  name: string;
}

/** GET /api/v1/operator/product-reviews 항목. 요청일(submittedAt) 내림차순. */
export interface ReviewListItem {
  id: string;
  company: CompanySummary;
  productName: string;
  status: ReviewStatus;
  /** ISO 8601 UTC */
  submittedAt: string;
}

export interface ReviewListResponse {
  items: ReviewListItem[];
  nextCursor: string | null;
}

/**
 * GET /api/v1/operator/product-reviews/counts. 심사가 없는 상태도 0으로 온다(BE ROC-176).
 * 화면은 값이 없으면(불러오는 중·실패) 카드 영역을 그리지 않는다.
 */
export interface ReviewCounts {
  pending: number;
  approved: number;
  rejected: number;
}

/**
 * 심사 대상 수정본(ADR-033 모양: description = 상품 상세 설명, keyFeatures 있음, companyDescription 없음).
 * V8 전 수정본은 totalAmount·amountUnit이 모두 null이다(backend RevisionResponse).
 */
export interface ReviewRevision {
  id: string;
  revisionNo: number;
  name: string;
  /** 소분류 id. 이름은 응답에 없어 GET /categories 목록에서 찾는다. 분류를 고르지 않은 수정본은 null. */
  categoryId: number | null;
  price: number;
  /** 전체 중량·용량(소수 둘째 자리까지). */
  totalAmount: number | null;
  /** g 또는 ml */
  amountUnit: string | null;
  unitLabel: string;
  keywords: string[];
  keyFeatures: string;
  description: string;
  mainProductImageId: string;
  createdAt: string;
}

/** 대표 이미지. url은 BE ROC-175에서 붙는다. */
export interface ReviewImage {
  id: string;
  mimeType: string;
  byteSize: number;
  url: string;
}

/** 같은 등록 건의 이전 심사(지금 심사보다 먼저 제출된 것만, 최근 순). */
export interface ReviewHistoryItem {
  id: string;
  status: ReviewStatus;
  reason: string | null;
  submittedAt: string;
  reviewedAt: string | null;
}

/** GET /api/v1/operator/product-reviews/{productReviewId} */
export interface ReviewDetail {
  id: string;
  status: ReviewStatus;
  submittedAt: string;
  reviewedAt: string | null;
  reason: string | null;
  company: CompanySummary;
  productDraftId: string;
  revision: ReviewRevision;
  mainProductImage: ReviewImage;
  latestProductCheck: ProductCheck | null;
  history: ReviewHistoryItem[];
}

/** POST …/{id}/approve 200 */
export interface ApproveReviewResponse {
  productReviewId: string;
  status: 'approved';
  productDraftStatus: 'approved';
  productId: string;
  listedAt: string;
}

/** POST …/{id}/reject 200 */
export interface RejectReviewResponse {
  productReviewId: string;
  status: 'rejected';
  productDraftStatus: 'rejected';
}
