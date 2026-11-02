/*
 * 운영자 진열 심사(SCR-025·026) 응답 모양. backend origin/develop의 실제 응답(ROC-114·130 확정 ADR)을 옮겼다.
 * ROC-50은 목데이터로 그리고, 실제 조회·승인·반려 연동은 ROC-51에서 같은 타입으로 한다.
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
 * 상태별 건수. 건수 API는 BE ROC-176에서 정한다(경로·필드 미정, 예시 모양).
 * 화면은 값이 없으면(undefined) 카드 영역을 그리지 않는다.
 */
export interface ReviewCounts {
  pending: number;
  approved: number;
  rejected: number;
}

/**
 * 심사 대상 수정본. 화면은 ADR-033 모양(description = 상품 상세 설명, keyFeatures 추가, companyDescription 없음)을 쓴다.
 * 실제 응답은 ROC-172 전까지 companyDescription이 있고 keyFeatures가 없다(ROC-51에서 맞춤).
 */
export interface ReviewRevision {
  id: string;
  revisionNo: number;
  name: string;
  /** 소분류 id. 이름은 응답에 없어 목데이터로 찾는다(ROC-173 이후 교체). */
  categoryId: number;
  price: number;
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

/** 문구 검사에서 걸린 표현(backend ContentHit). field는 name·description 등, 키워드는 keywords[0]처럼 위치가 붙는다. */
export interface ContentHit {
  text: string;
  field: string;
  start: number;
  end: number;
}

/** 최신 문구 검사. 걸린 표현이 없으면 pass. */
export interface ProductCheck {
  result: 'pass' | 'fail';
  hits: ContentHit[];
  checkedAt: string;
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
