import type {
  ApproveReviewResponse,
  CompanySummary,
  RejectReviewResponse,
  ReviewCounts,
  ReviewDetail,
  ReviewHistoryItem,
  ReviewImage,
  ReviewListItem,
  ReviewListResponse,
  ReviewRevision,
  ReviewStatus,
} from '../pages/admin/reviewTypes';
import { unexpectedResponseError } from './apiError';
import { getJson, postJson } from './client';
import type { ContentHit, ProductCheck } from './productCheck';

/*
 * 운영자 진열 심사 API(백엔드 API 명세 §7, backend develop OperatorProductReviewController 기준). 운영자만 부른다.
 * 오류: 404 NOT_FOUND(없는 요청), 409 REVIEW_ALREADY_DECIDED(이미 처리됨), 409 CONFLICT(등록 건 상태가 맞지 않음),
 * 반려 사유 400 REASON_REQUIRED(앞뒤 공백을 지운 뒤 비어 있음)·400 INVALID_INPUT(500자 초과, details.fields reason).
 * 승인·반려는 Idempotency-Key 대상이 아니라 헤더를 붙이지 않는다(ADR-012).
 */

export const PRODUCT_REVIEWS_PATH = '/operator/product-reviews';

/** 없는 진열 요청의 404 오류 코드(공통 코드). */
export const REVIEW_NOT_FOUND_CODE = 'NOT_FOUND';
/** 다른 운영자가 먼저 승인·반려한 요청의 409 오류 코드. */
export const REVIEW_ALREADY_DECIDED_CODE = 'REVIEW_ALREADY_DECIDED';
/** 반려 사유가 비었을 때의 400 오류 코드. */
export const REASON_REQUIRED_CODE = 'REASON_REQUIRED';
/** 반려 사유 500자 초과는 공통 INVALID_INPUT에 details.fields[{ field: 'reason' }]로 온다. */
export const REASON_FIELD = 'reason';

// 8-4-4-4-12 16진수. 백엔드는 형식이 다른 id를 404가 아니라 400 INVALID_INPUT으로 돌려준다.
const UUID_FORMAT = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 진열 요청 id(uuid) 형식인지. 아니면 상세를 요청하지 않고 찾을 수 없는 요청으로 처리한다. */
export function isProductReviewId(value: string): boolean {
  return UUID_FORMAT.test(value);
}

export interface ProductReviewListQuery {
  /** 없으면 전체 상태. */
  status?: ReviewStatus;
  /** 이전 응답의 nextCursor. 첫 페이지는 비운다. */
  cursor?: string;
}

const REVIEW_STATUSES: ReadonlySet<string> = new Set<ReviewStatus>([
  'pending',
  'approved',
  'rejected',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

function isReviewStatus(value: unknown): value is ReviewStatus {
  return typeof value === 'string' && REVIEW_STATUSES.has(value);
}

function isCount(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0;
}

function readCompany(value: unknown): CompanySummary | null {
  if (!isRecord(value) || !isNonEmptyString(value.id) || !isString(value.name)) return null;
  return { id: value.id, name: value.name };
}

function readListItem(value: unknown): ReviewListItem | null {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value.id) ||
    !isString(value.productName) ||
    !isReviewStatus(value.status) ||
    !isNonEmptyString(value.submittedAt)
  ) {
    return null;
  }
  const company = readCompany(value.company);
  if (!company) return null;
  return {
    id: value.id,
    company,
    productName: value.productName,
    status: value.status,
    submittedAt: value.submittedAt,
  };
}

function parseListResponse(data: unknown, status: number): ReviewListResponse {
  if (!isRecord(data) || !Array.isArray(data.items)) throw unexpectedResponseError(status);
  const items: ReviewListItem[] = [];
  for (const raw of data.items) {
    const item = readListItem(raw);
    if (!item) throw unexpectedResponseError(status);
    items.push(item);
  }
  const nextCursor = isNonEmptyString(data.nextCursor) ? data.nextCursor : null;
  return { items, nextCursor };
}

function parseCounts(data: unknown, status: number): ReviewCounts {
  if (
    !isRecord(data) ||
    !isCount(data.pending) ||
    !isCount(data.approved) ||
    !isCount(data.rejected)
  ) {
    throw unexpectedResponseError(status);
  }
  return { pending: data.pending, approved: data.approved, rejected: data.rejected };
}

function readRevision(value: unknown): ReviewRevision | null {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value.id) ||
    !Number.isInteger(value.revisionNo) ||
    !isString(value.name) ||
    !(value.categoryId === null || Number.isInteger(value.categoryId)) ||
    // 금액은 원 단위 정수(api-convention).
    !Number.isInteger(value.price) ||
    !(value.totalAmount === null || typeof value.totalAmount === 'number') ||
    !isNullableString(value.amountUnit) ||
    !isString(value.unitLabel) ||
    !isString(value.keyFeatures) ||
    !Array.isArray(value.keywords) ||
    !value.keywords.every(isString) ||
    !isString(value.description) ||
    !isNonEmptyString(value.mainProductImageId) ||
    !isNonEmptyString(value.createdAt)
  ) {
    return null;
  }
  return {
    id: value.id,
    // Number.isInteger는 타입을 좁히지 않아 위에서 확인한 값을 숫자로 적는다.
    revisionNo: value.revisionNo as number,
    name: value.name,
    categoryId: value.categoryId as number | null,
    price: value.price as number,
    totalAmount: value.totalAmount,
    amountUnit: value.amountUnit,
    unitLabel: value.unitLabel,
    keywords: value.keywords,
    keyFeatures: value.keyFeatures,
    description: value.description,
    mainProductImageId: value.mainProductImageId,
    createdAt: value.createdAt,
  };
}

function readImage(value: unknown): ReviewImage | null {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value.id) ||
    !isString(value.mimeType) ||
    !Number.isInteger(value.byteSize) ||
    !isString(value.url)
  ) {
    return null;
  }
  return {
    id: value.id,
    mimeType: value.mimeType,
    byteSize: value.byteSize as number,
    url: value.url,
  };
}

function readHit(value: unknown): ContentHit | null {
  if (
    !isRecord(value) ||
    !isString(value.text) ||
    !isString(value.field) ||
    !Number.isInteger(value.start) ||
    !Number.isInteger(value.end)
  ) {
    return null;
  }
  return {
    text: value.text,
    field: value.field,
    start: value.start as number,
    end: value.end as number,
  };
}

/** 최신 검사. 검사 기록이 없으면 null이고, 모양이 다르면 undefined. */
function readProductCheck(value: unknown): ProductCheck | null | undefined {
  if (value === null) return null;
  if (
    !isRecord(value) ||
    (value.result !== 'pass' && value.result !== 'fail') ||
    !Array.isArray(value.hits) ||
    !isNonEmptyString(value.checkedAt)
  ) {
    return undefined;
  }
  const hits: ContentHit[] = [];
  for (const raw of value.hits) {
    const hit = readHit(raw);
    if (!hit) return undefined;
    hits.push(hit);
  }
  return { result: value.result, hits, checkedAt: value.checkedAt };
}

function readHistoryItem(value: unknown): ReviewHistoryItem | null {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value.id) ||
    !isReviewStatus(value.status) ||
    !isNullableString(value.reason) ||
    !isNonEmptyString(value.submittedAt) ||
    !isNullableString(value.reviewedAt)
  ) {
    return null;
  }
  return {
    id: value.id,
    status: value.status,
    reason: value.reason,
    submittedAt: value.submittedAt,
    reviewedAt: value.reviewedAt,
  };
}

function parseDetail(data: unknown, status: number): ReviewDetail {
  if (
    !isRecord(data) ||
    !isNonEmptyString(data.id) ||
    !isReviewStatus(data.status) ||
    !isNonEmptyString(data.submittedAt) ||
    !isNullableString(data.reviewedAt) ||
    !isNullableString(data.reason) ||
    !isNonEmptyString(data.productDraftId) ||
    !Array.isArray(data.history)
  ) {
    throw unexpectedResponseError(status);
  }
  const company = readCompany(data.company);
  const revision = readRevision(data.revision);
  const mainProductImage = readImage(data.mainProductImage);
  const latestProductCheck = readProductCheck(data.latestProductCheck);
  const history = data.history.map(readHistoryItem);
  if (
    !company ||
    !revision ||
    !mainProductImage ||
    latestProductCheck === undefined ||
    history.some((item) => item === null)
  ) {
    throw unexpectedResponseError(status);
  }
  return {
    id: data.id,
    status: data.status,
    submittedAt: data.submittedAt,
    reviewedAt: data.reviewedAt,
    reason: data.reason,
    company,
    productDraftId: data.productDraftId,
    revision,
    mainProductImage,
    latestProductCheck,
    history: history as ReviewHistoryItem[],
  };
}

function parseApproveResponse(data: unknown, status: number): ApproveReviewResponse {
  if (
    !isRecord(data) ||
    !isNonEmptyString(data.productReviewId) ||
    data.status !== 'approved' ||
    data.productDraftStatus !== 'approved' ||
    !isNonEmptyString(data.productId) ||
    !isNonEmptyString(data.listedAt)
  ) {
    throw unexpectedResponseError(status);
  }
  return {
    productReviewId: data.productReviewId,
    status: data.status,
    productDraftStatus: data.productDraftStatus,
    productId: data.productId,
    listedAt: data.listedAt,
  };
}

function parseRejectResponse(data: unknown, status: number): RejectReviewResponse {
  if (
    !isRecord(data) ||
    !isNonEmptyString(data.productReviewId) ||
    data.status !== 'rejected' ||
    data.productDraftStatus !== 'rejected'
  ) {
    throw unexpectedResponseError(status);
  }
  return {
    productReviewId: data.productReviewId,
    status: data.status,
    productDraftStatus: data.productDraftStatus,
  };
}

function reviewPath(productReviewId: string): string {
  return `${PRODUCT_REVIEWS_PATH}/${encodeURIComponent(productReviewId)}`;
}

/** 값이 있는 조건만 쿼리 문자열로 만든다. size는 보내지 않고 서버 기본값(20)을 쓴다. */
function toListPath({ status, cursor }: ProductReviewListQuery): string {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (cursor) params.set('cursor', cursor);
  const query = params.toString();
  return query ? `${PRODUCT_REVIEWS_PATH}?${query}` : PRODUCT_REVIEWS_PATH;
}

/** 진열 요청 목록 한 페이지. 요청일(submittedAt) 내림차순이고 빈 결과는 items가 빈 배열이다. */
export function getProductReviews(query: ProductReviewListQuery = {}): Promise<ReviewListResponse> {
  return getJson(toListPath(query), parseListResponse);
}

/** 상태별 건수. */
export function getProductReviewCounts(): Promise<ReviewCounts> {
  return getJson(`${PRODUCT_REVIEWS_PATH}/counts`, parseCounts);
}

/** 진열 요청 상세. 없는 요청은 404 NOT_FOUND. */
export function getProductReview(productReviewId: string): Promise<ReviewDetail> {
  return getJson(reviewPath(productReviewId), parseDetail);
}

/** 진열 승인. 요청 본문은 없다. 승인하면 바로 장보기에 진열된다. */
export function approveProductReview(productReviewId: string): Promise<ApproveReviewResponse> {
  return postJson(`${reviewPath(productReviewId)}/approve`, undefined, parseApproveResponse);
}

/** 진열 반려. 사유는 기업 화면에 그대로 보인다. */
export function rejectProductReview(
  productReviewId: string,
  reason: string,
): Promise<RejectReviewResponse> {
  return postJson(`${reviewPath(productReviewId)}/reject`, { reason }, parseRejectResponse);
}
