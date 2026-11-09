import type {
  ProductDraftDetail,
  ProductDraftListItem,
  ProductDraftReview,
  ProductDraftRevision,
  ProductDraftStatus,
} from '../pages/biz/companyProductTypes';
import type { ProductDraftInput } from '../pages/biz/productCreateTypes';
import { unexpectedResponseError } from './apiError';
import { getJson, postJson } from './client';
import { collectCursorPages, type CursorPage } from './cursorPages';
import { IDEMPOTENCY_KEY_HEADER } from './idempotency';
import { type ContentHit, type ProductCheck, readContentHit } from './productCheck';

/*
 * 상품 등록 건 API(백엔드 API 명세 §6, backend develop ProductDraftController 기준). 기업만 부른다(소비자·운영자 403 FORBIDDEN).
 * - GET /product-drafts: 목록(cursor·size·status, updatedAt 내림차순). GET /product-drafts/{id}: 상세(최신 수정본·심사 이력).
 *   기업 상품·진열 요청 관리(SCR-016)와 반려 상품 재요청(SCR-022)이 쓴다(ROC-48).
 * - POST /product-drafts: 등록 건 생성 `{ entryPath }`.
 * - POST /product-drafts/{id}/revisions: 수정본 저장. 저장할 때마다 새 수정본이 쌓이고, 금지어가 있어도 201이다.
 * - POST /product-drafts/{id}/submit: 진열 요청(재요청 포함, ROC-49). 본문 없이 Idempotency-Key 헤더가 필수다.
 * 등록 건 생성과 수정본 저장에는 Idempotency-Key가 필요 없다(진열 요청 submit만 필요).
 *
 * 수정본 저장 오류(앞에서 걸린 하나만 응답): 404 DRAFT_NOT_FOUND → 403 FORBIDDEN_COMPANY → 400 REQUIRED_FIELD_MISSING
 * → 400 INVALID_INPUT(price·categoryId·totalAmount·mainProductImageId, details.fields) → 400 INVALID_TEST_PRICE
 * → 400 TOO_MANY_KEYWORDS, 그리고 409 PRODUCT_LISTED. 입력 칸 오류는 productDraftErrors.ts가 칸별로 나눈다.
 *
 * 진열 요청 오류(앞에서 걸린 하나만 응답, backend ADR content-check·listed-product-edit-lock·reject-resubmit):
 * 404 DRAFT_NOT_FOUND → 403 FORBIDDEN_COMPANY → 400 INVALID_INPUT(Idempotency-Key 헤더) → (같은 키의 성공 기록이 있으면 201 재생)
 * → 409 PRODUCT_LISTED(승인됨) → 409 REVIEW_ALREADY_PENDING → 409 CONFLICT(반려 뒤 수정 없음·같은 키 다른 요청)
 * → 400 NO_REVISION → 400 REQUIRED_FIELD_MISSING(details.fields) → 400 CONTENT_CHECK_FAILED(details.hits).
 * 오류 안내는 productSubmitErrors.ts가 나눈다.
 */

export const PRODUCT_DRAFTS_PATH = '/product-drafts';

/**
 * 한 쪽에 받는 등록 건 수. backend size 상한(1~100, 기본 20)까지 크게 받아 요청 수를 줄인다.
 * 한 기업의 등록 건은 많아야 수십~수백 건이라 보통 한두 번에 끝난다.
 */
export const PRODUCT_DRAFT_PAGE_SIZE = 100;

/** 전체 받기에서 이어 받는 최대 쪽 수. 끝나지 않는 cursor에 무한히 매달리지 않는 안전장치다(100개씩 50쪽 = 5,000건). */
export const PRODUCT_DRAFT_PAGE_LIMIT = 50;

/** 1차 분석 결과에서 이어서 만든 등록 건은 analysis, 바로 만들기는 direct. */
export type ProductDraftEntryPath = 'analysis' | 'direct';

/** 등록 건 생성 응답 중 화면이 쓰는 값. 이후 수정본 저장 경로에 이 id를 쓴다. */
export interface CreatedProductDraft {
  id: string;
}

/** 수정본 저장 201 응답. productCheck는 방금 저장한 수정본의 문구 검사 결과다. */
export interface SavedProductRevision {
  id: string;
  revisionNo: number;
  /** 검사 결과가 없는 서버면 null이다(화면은 "검사 전"으로 본다). */
  productCheck: ProductCheck | null;
  /** ISO 8601 UTC */
  createdAt: string;
}

/** 진열 요청 201 응답. 같은 키로 다시 보내면 그 사이 심사가 끝났어도 처음과 같은 응답이다(status는 언제나 pending). */
export interface SubmittedProductReview {
  productReviewId: string;
  productDraftId: string;
  status: string;
  /** 서버 안내 문구. 예: 운영자 승인 후 장보기에 진열됩니다. */
  message: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function parseCreatedDraft(data: unknown, status: number): CreatedProductDraft {
  if (!isRecord(data) || !isNonEmptyString(data.id)) throw unexpectedResponseError(status);
  return { id: data.id };
}

/** 모양이 다르면 undefined(null은 "검사 결과 없음"이라 유효한 값이다). */
function readProductCheck(value: unknown): ProductCheck | null | undefined {
  if (value === null) return null;
  if (
    !isRecord(value) ||
    (value.result !== 'pass' && value.result !== 'fail') ||
    !Array.isArray(value.hits) ||
    typeof value.checkedAt !== 'string'
  ) {
    return undefined;
  }
  const hits: ContentHit[] = [];
  for (const item of value.hits) {
    const hit = readContentHit(item);
    if (!hit) return undefined;
    hits.push(hit);
  }
  return { result: value.result, hits, checkedAt: value.checkedAt };
}

function parseSavedRevision(data: unknown, status: number): SavedProductRevision {
  if (
    !isRecord(data) ||
    !isNonEmptyString(data.id) ||
    typeof data.revisionNo !== 'number' ||
    typeof data.createdAt !== 'string'
  ) {
    throw unexpectedResponseError(status);
  }
  const productCheck = readProductCheck(data.productCheck);
  if (productCheck === undefined) throw unexpectedResponseError(status);
  return { id: data.id, revisionNo: data.revisionNo, productCheck, createdAt: data.createdAt };
}

function parseSubmittedReview(data: unknown, status: number): SubmittedProductReview {
  if (
    !isRecord(data) ||
    !isNonEmptyString(data.productReviewId) ||
    !isNonEmptyString(data.productDraftId) ||
    typeof data.status !== 'string' ||
    typeof data.message !== 'string'
  ) {
    throw unexpectedResponseError(status);
  }
  return {
    productReviewId: data.productReviewId,
    productDraftId: data.productDraftId,
    status: data.status,
    message: data.message,
  };
}

/** 등록 건을 만든다. 처음 "최종 미리보기"를 누를 때 한 번만 부른다. */
export function createProductDraft(entryPath: ProductDraftEntryPath): Promise<CreatedProductDraft> {
  return postJson(PRODUCT_DRAFTS_PATH, { entryPath }, parseCreatedDraft);
}

/** 수정본을 저장한다. 요청 본문은 입력값 그대로이고 amountUnit(서버가 카테고리에서 복사)·companyDescription은 없다. */
export function saveProductRevision(
  productDraftId: string,
  input: ProductDraftInput,
): Promise<SavedProductRevision> {
  return postJson(
    `${PRODUCT_DRAFTS_PATH}/${encodeURIComponent(productDraftId)}/revisions`,
    input,
    parseSavedRevision,
  );
}

/**
 * 진열 요청을 보낸다(201, 본문 없음). 반려 뒤 재요청도 같은 API다.
 * - idempotencyKey는 시도마다 `submit-{uuid}` 같은 ASCII 키를 부르는 쪽이 만든다. 키 규칙은 productSubmitAttempts.ts가 맡는다:
 *   결과를 모를 때(연결 실패·시간 초과·5xx·2xx인데 본문 모양이 틀림)만 같은 키, 업무 오류(4xx) 뒤나 재요청은 새 키.
 * - 재요청은 반려된 수정본을 고쳐 새 수정본으로 저장한 뒤 새 키로 보낸다. 반려된 수정본 그대로면 409 CONFLICT다.
 *   반려된 첫 요청의 키를 쓰면 새 심사 없이 처음 응답(201)만 재생된다.
 * 실패하면 ApiError를 던진다.
 */
export function submitProductDraft(
  productDraftId: string,
  idempotencyKey: string,
): Promise<SubmittedProductReview> {
  return postJson(
    `${PRODUCT_DRAFTS_PATH}/${encodeURIComponent(productDraftId)}/submit`,
    undefined,
    parseSubmittedReview,
    { headers: { [IDEMPOTENCY_KEY_HEADER]: idempotencyKey } },
  );
}

/** 목록 한 쪽 조회 조건. cursor는 이전 응답의 nextCursor를 그대로 넘긴다(불투명 문자열). */
export interface ProductDraftListQuery {
  cursor?: string;
  /** 1~100. 없으면 서버 기본값(20). */
  size?: number;
  /** 한 상태만 받는다. 없으면 모든 상태다. */
  status?: ProductDraftStatus;
}

const DRAFT_STATUSES: ReadonlySet<unknown> = new Set<ProductDraftStatus>([
  'draft',
  'pending',
  'approved',
  'rejected',
]);
const REVIEW_STATUSES: ReadonlySet<unknown> = new Set<ProductDraftReview['status']>([
  'pending',
  'approved',
  'rejected',
]);

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

function isEntryPath(value: unknown): value is ProductDraftEntryPath {
  return value === 'analysis' || value === 'direct';
}

function readDraftListItem(value: unknown): ProductDraftListItem | null {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value.id) ||
    !isEntryPath(value.entryPath) ||
    !DRAFT_STATUSES.has(value.status) ||
    !isNullableString(value.name) ||
    // 금액은 원 단위 정수(api-convention). 수정본이 없으면 null이다.
    !(value.price === null || Number.isInteger(value.price)) ||
    !isNullableString(value.productId) ||
    typeof value.updatedAt !== 'string'
  ) {
    return null;
  }
  return {
    id: value.id,
    entryPath: value.entryPath,
    status: value.status as ProductDraftStatus,
    name: value.name,
    // Number.isInteger는 타입을 좁히지 않아 위에서 확인한 값을 숫자로 적는다.
    price: value.price as number | null,
    productId: value.productId,
    updatedAt: value.updatedAt,
  };
}

function parseDraftListPage(data: unknown, status: number): CursorPage<ProductDraftListItem> {
  if (!isRecord(data) || !Array.isArray(data.items) || !('nextCursor' in data)) {
    throw unexpectedResponseError(status);
  }
  const { nextCursor } = data;
  if (nextCursor !== null && typeof nextCursor !== 'string') throw unexpectedResponseError(status);
  const items: ProductDraftListItem[] = [];
  for (const value of data.items) {
    const item = readDraftListItem(value);
    // 모양이 다른 건 하나를 빼면 목록에서 등록 건이 조용히 사라지므로 목록 전체를 형식 오류로 본다.
    if (!item) throw unexpectedResponseError(status);
    items.push(item);
  }
  // 빈 문자열 cursor는 다음 쪽 없음과 같이 다룬다(그대로 보내면 서버가 생략으로 읽어 첫 쪽이 다시 온다).
  return { items, nextCursor: nextCursor ? nextCursor : null };
}

function draftListPath({ cursor, size, status }: ProductDraftListQuery): string {
  const params = new URLSearchParams();
  if (cursor) params.set('cursor', cursor);
  if (size !== undefined) params.set('size', String(size));
  if (status) params.set('status', status);
  const query = params.toString();
  return query ? `${PRODUCT_DRAFTS_PATH}?${query}` : PRODUCT_DRAFTS_PATH;
}

/**
 * 등록 건 목록 한 쪽(최근 수정이 먼저, updatedAt 내림차순). 실패하면 ApiError를 던진다.
 * 오류: 403 FORBIDDEN(기업 아님)·400 INVALID_INPUT(cursor·size·status 형식).
 * 목록에는 분류·요청일·반려 사유가 없다. 그 값은 상세(getProductDraft)의 reviews에서 받는다.
 * @param signal 화면을 떠나면 요청을 취소하는 데 쓴다(TanStack Query의 signal)
 */
export function getProductDraftsPage(
  query: ProductDraftListQuery = {},
  signal?: AbortSignal,
): Promise<CursorPage<ProductDraftListItem>> {
  return getJson(draftListPath(query), parseDraftListPage, { signal });
}

/**
 * 등록 건을 모두 받는다(쪽 이어 받기 규칙은 collectCursorPages). 기업 상품 관리 목록이 상태별 건수를 이 목록에서 세므로
 * 첫 쪽만 받지 않고 끝까지 받는다. 일부 목록을 정상처럼 돌려주지 않는다.
 */
export function getAllProductDrafts(signal?: AbortSignal): Promise<ProductDraftListItem[]> {
  return collectCursorPages(
    (cursor, pageSignal) =>
      getProductDraftsPage({ cursor, size: PRODUCT_DRAFT_PAGE_SIZE }, pageSignal),
    PRODUCT_DRAFT_PAGE_LIMIT,
    signal,
  );
}

function readRevision(value: unknown): ProductDraftRevision | null {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value.id) ||
    !Number.isInteger(value.revisionNo) ||
    typeof value.name !== 'string' ||
    !Number.isInteger(value.categoryId) ||
    !Number.isInteger(value.price) ||
    // 단위가 생기기 전에 저장한 수정본은 전체 중량·단위가 null이다.
    !(value.totalAmount === null || typeof value.totalAmount === 'number') ||
    !(value.amountUnit === null || value.amountUnit === 'g' || value.amountUnit === 'ml') ||
    typeof value.unitLabel !== 'string' ||
    typeof value.keyFeatures !== 'string' ||
    !Array.isArray(value.keywords) ||
    !value.keywords.every((keyword) => typeof keyword === 'string') ||
    typeof value.description !== 'string' ||
    !isNonEmptyString(value.mainProductImageId) ||
    typeof value.createdAt !== 'string'
  ) {
    return null;
  }
  return {
    id: value.id,
    revisionNo: value.revisionNo as number,
    name: value.name,
    categoryId: value.categoryId as number,
    price: value.price as number,
    totalAmount: value.totalAmount,
    amountUnit: value.amountUnit,
    unitLabel: value.unitLabel,
    keyFeatures: value.keyFeatures,
    keywords: value.keywords as string[],
    description: value.description,
    mainProductImageId: value.mainProductImageId,
    createdAt: value.createdAt,
  };
}

function readReview(value: unknown): ProductDraftReview | null {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value.id) ||
    !REVIEW_STATUSES.has(value.status) ||
    !isNullableString(value.reason) ||
    typeof value.submittedAt !== 'string' ||
    !isNullableString(value.reviewedAt)
  ) {
    return null;
  }
  return {
    id: value.id,
    status: value.status as ProductDraftReview['status'],
    reason: value.reason,
    submittedAt: value.submittedAt,
    reviewedAt: value.reviewedAt,
  };
}

function parseDraftDetail(data: unknown, status: number): ProductDraftDetail {
  if (
    !isRecord(data) ||
    !isNonEmptyString(data.id) ||
    !isEntryPath(data.entryPath) ||
    !DRAFT_STATUSES.has(data.status) ||
    !isNullableString(data.productId) ||
    !Array.isArray(data.reviews) ||
    typeof data.updatedAt !== 'string'
  ) {
    throw unexpectedResponseError(status);
  }
  const latestRevision = data.latestRevision === null ? null : readRevision(data.latestRevision);
  if (data.latestRevision !== null && !latestRevision) throw unexpectedResponseError(status);
  const reviews: ProductDraftReview[] = [];
  for (const value of data.reviews) {
    const review = readReview(value);
    if (!review) throw unexpectedResponseError(status);
    reviews.push(review);
  }
  return {
    id: data.id,
    entryPath: data.entryPath,
    status: data.status as ProductDraftStatus,
    productId: data.productId,
    latestRevision,
    // 최신 심사가 먼저(submittedAt 내림차순, 서버가 정한 순서 그대로).
    reviews,
    updatedAt: data.updatedAt,
  };
}

/**
 * 등록 건 상세(최신 수정본·심사 이력). 반려 사유는 reviews[0].reason, 요청일은 reviews[0].submittedAt이다.
 * 대표 이미지는 id(mainProductImageId)만 있고 주소는 없다. 최신 문구 검사 결과(latestProductCheck)는 화면이 쓰지 않아 읽지 않는다.
 * 오류: 404 DRAFT_NOT_FOUND → 403 FORBIDDEN_COMPANY(다른 기업의 등록 건). 실패하면 ApiError를 던진다.
 */
export function getProductDraft(
  productDraftId: string,
  signal?: AbortSignal,
): Promise<ProductDraftDetail> {
  return getJson(`${PRODUCT_DRAFTS_PATH}/${encodeURIComponent(productDraftId)}`, parseDraftDetail, {
    signal,
  });
}
