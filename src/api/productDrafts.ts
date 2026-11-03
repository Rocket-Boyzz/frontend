import type { ProductDraftInput } from '../pages/biz/productCreateTypes';
import { unexpectedResponseError } from './apiError';
import { postJson } from './client';
import type { ContentHit, ProductCheck } from './productCheck';

/*
 * 상품 등록 건 API(백엔드 API 명세 §6, backend develop ProductDraftController 기준). 기업만 부른다(소비자·운영자 403 FORBIDDEN).
 * - POST /product-drafts: 등록 건 생성 `{ entryPath }`.
 * - POST /product-drafts/{id}/revisions: 수정본 저장. 저장할 때마다 새 수정본이 쌓이고, 금지어가 있어도 201이다.
 * 등록 건 생성과 수정본 저장에는 Idempotency-Key가 필요 없다(진열 요청 submit만 필요, ROC-49).
 *
 * 수정본 저장 오류(앞에서 걸린 하나만 응답): 404 DRAFT_NOT_FOUND → 403 FORBIDDEN_COMPANY → 400 REQUIRED_FIELD_MISSING
 * → 400 INVALID_INPUT(price·categoryId·totalAmount·mainProductImageId, details.fields) → 400 INVALID_TEST_PRICE
 * → 400 TOO_MANY_KEYWORDS, 그리고 409 PRODUCT_LISTED. 입력 칸 오류는 productDraftErrors.ts가 칸별로 나눈다.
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

function readHit(value: unknown): ContentHit | null {
  if (
    !isRecord(value) ||
    typeof value.text !== 'string' ||
    typeof value.field !== 'string' ||
    typeof value.start !== 'number' ||
    typeof value.end !== 'number'
  ) {
    return null;
  }
  return { text: value.text, field: value.field, start: value.start, end: value.end };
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
    const hit = readHit(item);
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
