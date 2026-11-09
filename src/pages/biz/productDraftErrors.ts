import { ApiError } from '../../api/apiError';
import { toLoadError } from '../../components/shop/loadError';
import type { LoadError } from '../../components/shop/LoadErrorNotice';
import type { ProductCreateErrors } from './productCreateForm';
import type { ProductCreateFieldName } from './productCreateTypes';

/*
 * 수정본 저장(POST /product-drafts/{id}/revisions) 오류를 입력칸 문구와 화면 수준 오류로 나눈다
 * (backend ADR 2026-10-29-product-draft-api·product-total-amount).
 * - 입력 오류(400 REQUIRED_FIELD_MISSING·INVALID_INPUT)는 details.fields[].field·reason을 해당 칸에 보인다.
 * - details 없이 오는 400 INVALID_TEST_PRICE·TOO_MANY_KEYWORDS는 코드로 가격·키워드 칸에 보인다.
 * - 그 밖(409 PRODUCT_LISTED, 403 FORBIDDEN_COMPANY, 404 DRAFT_NOT_FOUND, details 없는 400, 연결 실패, 5xx)은 화면 수준 오류다.
 */

export const DRAFT_NOT_FOUND_CODE = 'DRAFT_NOT_FOUND';
const INVALID_TEST_PRICE_CODE = 'INVALID_TEST_PRICE';
const TOO_MANY_KEYWORDS_CODE = 'TOO_MANY_KEYWORDS';

/** 서버 요청 필드 이름 → 이 화면의 입력칸. 소분류 칸이 요청의 categoryId다. 대표 이미지는 칸이 아니라 따로 둔다. */
const SERVER_FIELD_TO_INPUT: Readonly<Record<string, ProductCreateFieldName>> = {
  name: 'name',
  categoryId: 'subCategoryId',
  price: 'price',
  totalAmount: 'totalAmount',
  unitLabel: 'unitLabel',
  keyFeatures: 'keyFeatures',
  keywords: 'keywords',
  description: 'description',
};
const IMAGE_SERVER_FIELD = 'mainProductImageId';
// 키워드 원소 오류는 keywords[0]처럼 위치가 붙을 수 있다.
const KEYWORD_ELEMENT_FIELD = /^keywords\[\d+\]$/;

export interface SaveFailure {
  /** 칸별 서버 문구. */
  fieldErrors: ProductCreateErrors;
  /** 대표 이미지(mainProductImageId) 오류 문구. */
  imageError?: string;
  /** 칸으로 나눌 수 없는 오류. 화면 위에 보인다. */
  error?: LoadError;
  /** 등록 건이 없다는 오류(404 DRAFT_NOT_FOUND). 다음 저장에서 등록 건을 새로 만들어야 한다. */
  isDraftMissing: boolean;
}

function toInputField(serverField: string): ProductCreateFieldName | undefined {
  if (KEYWORD_ELEMENT_FIELD.test(serverField)) return 'keywords';
  return SERVER_FIELD_TO_INPUT[serverField];
}

/** 오류 응답의 details.fields를 입력칸·대표 이미지 문구로 나눈다(REQUIRED_FIELD_MISSING·INVALID_INPUT). 칸으로 나눌 수 없는 항목은 뺀다. */
export function toFieldFeedback(error: unknown): {
  fieldErrors: ProductCreateErrors;
  imageError?: string;
} {
  const apiError = error instanceof ApiError ? error : undefined;
  const fieldErrors: ProductCreateErrors = {};
  let imageError: string | undefined;

  for (const { field, reason } of apiError?.details?.fields ?? []) {
    if (field === IMAGE_SERVER_FIELD) {
      imageError ??= reason;
      continue;
    }
    const inputField = toInputField(field);
    // 같은 칸에 여러 이유가 오면 먼저 온 것을 보인다.
    if (inputField && !fieldErrors[inputField]) fieldErrors[inputField] = reason;
  }
  return { fieldErrors, ...(imageError !== undefined && { imageError }) };
}

export function toSaveFailure(error: unknown): SaveFailure {
  const apiError = error instanceof ApiError ? error : undefined;
  const isDraftMissing = apiError?.code === DRAFT_NOT_FOUND_CODE;
  const { fieldErrors, imageError } = toFieldFeedback(error);

  const hasFieldFeedback = Object.keys(fieldErrors).length > 0 || imageError !== undefined;
  if (!hasFieldFeedback && apiError?.message) {
    if (apiError.code === INVALID_TEST_PRICE_CODE) fieldErrors.price = apiError.message;
    if (apiError.code === TOO_MANY_KEYWORDS_CODE) fieldErrors.keywords = apiError.message;
  }

  const isShownOnField = Object.keys(fieldErrors).length > 0 || imageError !== undefined;
  return {
    fieldErrors,
    ...(imageError !== undefined && { imageError }),
    ...(!isShownOnField && { error: toLoadError(error) ?? {} }),
    isDraftMissing,
  };
}
