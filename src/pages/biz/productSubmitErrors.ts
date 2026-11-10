import { type ApiError, getApiErrorMessage, toApiError } from '../../api/apiError';
import { isResultUnknown } from '../../api/idempotency';
import { type ContentHit, type ProductCheck, readContentHit } from '../../api/productCheck';
import type { LoadError } from '../../components/shop/LoadErrorNotice';
import type { ProductCreateErrors } from './productCreateForm';
import { DRAFT_NOT_FOUND_CODE, toFieldFeedback } from './productDraftErrors';

/*
 * 진열 요청(POST /product-drafts/{id}/submit) 오류를 SCR-020 안내로 나눈다
 * (backend ADR content-check·product-review-submit-approve·listed-product-edit-lock·reject-resubmit).
 * - 400 CONTENT_CHECK_FAILED: details.hits를 검사 미통과 상태(Figma 51:1061)로 바꿔 감지 표현과 수정 안내를 보인다.
 * - 400 REQUIRED_FIELD_MISSING: 서버 문구 뒤에 details.fields의 빠진 항목 이름을 붙인다.
 * - 그 밖(NO_REVISION, 409 REVIEW_ALREADY_PENDING·PRODUCT_LISTED·CONFLICT, 403 FORBIDDEN_COMPANY, 404 DRAFT_NOT_FOUND 등)은
 *   서버 message와 requestId를 보인다. 다음 행동이 필요한 코드(NO_REVISION·CONFLICT·DRAFT_NOT_FOUND)는 message 뒤에 행동 안내를 덧붙인다.
 *   message가 비어 있을 때만 코드별 기본 문구를 쓴다.
 * - 연결 실패·5xx는 getApiErrorMessage의 다시 시도 문구를 쓴다.
 * 서버 오류 안내는 Figma에 프레임이 없어 공통 Notice(error)로 만든다.
 */

const CONTENT_CHECK_FAILED_CODE = 'CONTENT_CHECK_FAILED';
const REQUIRED_FIELD_MISSING_CODE = 'REQUIRED_FIELD_MISSING';
const INVALID_INPUT_CODE = 'INVALID_INPUT';

/** 서버 message가 비어 있을 때 쓰는 코드별 기본 문구(Figma 없음, 문구는 서버 ADR 메시지를 따라 정했다). */
const FALLBACK_MESSAGES: Readonly<Record<string, string>> = {
  NO_REVISION: '저장된 수정본이 없어요. ‘← 수정’에서 상품 정보를 먼저 저장해 주세요.',
  REVIEW_ALREADY_PENDING: '이미 심사 대기 중인 진열 요청이 있어요.',
  PRODUCT_LISTED: '승인된 상품은 내용을 바꾸거나 다시 진열 요청할 수 없어요.',
  CONFLICT:
    '진열 요청을 보낼 수 없는 상태예요. 반려된 내용 그대로는 다시 요청할 수 없으니 ‘← 수정’에서 고쳐 저장한 뒤 요청해 주세요.',
  REQUIRED_FIELD_MISSING: '필수 항목이 비어 있어요.',
  FORBIDDEN_COMPANY: '다른 기업의 등록 건이라 진열 요청을 보낼 수 없어요.',
  [DRAFT_NOT_FOUND_CODE]: '등록 건을 찾을 수 없어요. ‘← 수정’에서 다시 저장해 주세요.',
};

/**
 * 서버 문구만으로는 다음 행동을 알기 어려운 코드에 서버 문구 뒤로 덧붙이는 행동 안내(Figma 없음).
 * REVIEW_ALREADY_PENDING·PRODUCT_LISTED·FORBIDDEN_COMPANY는 사용자가 할 수 있는 일이 없어 서버 문구만 보인다.
 */
const ACTION_GUIDANCE: Readonly<Record<string, string>> = {
  NO_REVISION: '‘← 수정’에서 저장한 뒤 다시 요청해 주세요.',
  CONFLICT: '반려된 내용 그대로라면 ‘← 수정’에서 고쳐 저장한 뒤 다시 요청해 주세요.',
  [DRAFT_NOT_FOUND_CODE]: '‘← 수정’에서 다시 저장해 주세요.',
};

/** 서버 요청 필드 이름 → 안내에 쓰는 항목 이름. keywords[0]처럼 위치가 붙은 이름은 위치를 뗀 뒤 찾는다. */
const MISSING_FIELD_LABELS: Readonly<Record<string, string>> = {
  name: '상품명',
  categoryId: '소분류',
  price: '테스트 가격',
  totalAmount: '전체 중량',
  unitLabel: '용량·구성',
  keyFeatures: '핵심 특징',
  keywords: '검색 키워드',
  description: '상세 설명',
  mainProductImageId: '대표 이미지',
};
const ELEMENT_INDEX_SUFFIX = /\[\d+\]$/;
const TRAILING_PERIOD = /\.$/;

export interface SubmitFailure {
  /** 안내 문구와 requestId. check가 있으면 검사 미통과 상태로 보이므로 따로 보이지 않는다. */
  error?: LoadError;
  /** 400 CONTENT_CHECK_FAILED의 감지 결과. 최종 미리보기의 금지어 검사를 미통과로 바꾼다. */
  check?: ProductCheck;
  /**
   * 400 REQUIRED_FIELD_MISSING·INVALID_INPUT의 details.fields를 입력칸별로 나눈 문구(ROC-48). 입력칸이 보이는 재요청 화면(SCR-022)이 칸에 보인다.
   * 칸으로 나눌 수 있는 항목이 없으면 없다. error의 화면 위 안내는 그대로 두므로, 칸에 보이는 화면이 위 안내를 숨길지 정한다.
   */
  fieldErrors?: ProductCreateErrors;
  /** 같은 오류 중 대표 이미지(mainProductImageId) 문구. */
  imageError?: string;
  /** 등록 건이 없다는 오류(404 DRAFT_NOT_FOUND). 다음 저장에서 등록 건을 새로 만들어야 한다. */
  isDraftMissing: boolean;
  /**
   * 서버가 요청을 처리했는지 알 수 없는 실패(연결 실패·5xx·2xx인데 본문 모양이 틀림, isResultUnknown).
   * 이때 진열 요청 키가 남으므로, 같은 수정본으로 다시 보낼 때는 저장하지 않고 같은 키로 보낸다
   * (frontend ADR 2026-11-04-product-submit-idempotency-key).
   */
  isResultUnknown?: boolean;
}

function readHits(apiError: ApiError): ContentHit[] {
  const raw = apiError.details?.hits;
  if (!Array.isArray(raw)) return [];
  const hits: ContentHit[] = [];
  for (const item of raw) {
    const hit = readContentHit(item);
    // 한 건이라도 모양이 틀리면 일부만 보이지 않도록 전체를 버린다.
    if (!hit) return [];
    hits.push(hit);
  }
  return hits;
}

function missingFieldNames(apiError: ApiError): string[] {
  const names: string[] = [];
  for (const { field, reason } of apiError.details?.fields ?? []) {
    const name =
      MISSING_FIELD_LABELS[field.replace(ELEMENT_INDEX_SUFFIX, '')] ??
      reason.replace(TRAILING_PERIOD, '');
    if (name && !names.includes(name)) names.push(name);
  }
  return names;
}

function messageOf(apiError: ApiError): string {
  const message = getApiErrorMessage(apiError);
  // 서버 문구가 없으면 코드별 기본 문구로, 있으면 다음 행동이 필요한 코드에 한해 행동 안내를 덧붙인다.
  const isBusinessError = apiError.status !== null && apiError.status < 500;
  if (!isBusinessError) return message;
  if (!apiError.message) return FALLBACK_MESSAGES[apiError.code] ?? message;
  const guidance = ACTION_GUIDANCE[apiError.code];
  return guidance ? `${message} ${guidance}` : message;
}

export function toSubmitFailure(error: unknown, now: Date = new Date()): SubmitFailure {
  const apiError = toApiError(error);
  const isDraftMissing = apiError.code === DRAFT_NOT_FOUND_CODE;

  if (apiError.code === CONTENT_CHECK_FAILED_CODE) {
    const hits = readHits(apiError);
    if (hits.length > 0) {
      return {
        check: { result: 'fail', hits, checkedAt: now.toISOString() },
        isDraftMissing,
        isResultUnknown: false,
      };
    }
  }

  let message = messageOf(apiError);
  if (apiError.code === REQUIRED_FIELD_MISSING_CODE) {
    const names = missingFieldNames(apiError);
    if (names.length > 0) {
      message = `${message} 빠진 항목: ${names.join(', ')}. ‘← 수정’에서 채워 주세요.`;
    }
  }

  const isInputError =
    apiError.code === REQUIRED_FIELD_MISSING_CODE || apiError.code === INVALID_INPUT_CODE;
  const feedback = isInputError ? toFieldFeedback(apiError) : undefined;
  const hasFieldFeedback =
    feedback !== undefined &&
    (Object.keys(feedback.fieldErrors).length > 0 || feedback.imageError !== undefined);

  return {
    error: { message, ...(apiError.requestId && { requestId: apiError.requestId }) },
    ...(hasFieldFeedback && feedback),
    isDraftMissing,
    isResultUnknown: isResultUnknown(apiError),
  };
}
