import type { ProductDraftInput } from '../pages/biz/productCreateTypes';
import { unexpectedResponseError } from './apiError';
import { postJson } from './client';
import { IDEMPOTENCY_KEY_HEADER } from './idempotency';
import { type ContentHit, type ProductCheck, readContentHit } from './productCheck';

/*
 * 상품 등록 건 API(백엔드 API 명세 §6, backend develop ProductDraftController 기준). 기업만 부른다(소비자·운영자 403 FORBIDDEN).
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
