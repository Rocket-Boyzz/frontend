import { getApiErrorMessage, toApiError } from '../../api/apiError';
import type { LoadError } from '../../components/shop/LoadErrorNotice';

/*
 * 진열 중단(PATCH /company/products/{id} { status: "hidden" }) 오류를 화면 안내로 나눈다
 * (backend ADR product-hide, 앞에서 걸린 하나만 응답: 403 FORBIDDEN → 404 PRODUCT_NOT_FOUND → 403 FORBIDDEN_COMPANY → 400 INVALID_STATUS·INVALID_INPUT).
 * 문구는 서버 message를 그대로 쓰고(productSubmitErrors.ts와 같은 규칙), 다음 행동이 필요한 코드에만 행동 안내를 덧붙인다.
 * message가 비어 있을 때만 코드별 기본 문구를 쓴다. 연결 실패·5xx는 getApiErrorMessage의 다시 시도 문구다.
 * 화면 문구는 문서·Figma에 확정이 없어 기존 말투(해요체)로 정했다.
 */

/** 서버 message가 비어 있을 때 쓰는 코드별 기본 문구. */
const FALLBACK_MESSAGES: Readonly<Record<string, string>> = {
  PRODUCT_NOT_FOUND: '상품을 찾을 수 없어요. 목록을 새로 불러온 뒤 다시 확인해 주세요.',
  FORBIDDEN_COMPANY: '다른 기업의 상품은 진열을 중단할 수 없어요.',
  FORBIDDEN: '진열 중단은 기업 계정만 할 수 있어요.',
};

/** 서버 문구만으로는 다음 행동을 알기 어려운 코드에 덧붙이는 안내. 그 밖의 코드는 사용자가 할 수 있는 일이 없다. */
const ACTION_GUIDANCE: Readonly<Record<string, string>> = {
  PRODUCT_NOT_FOUND: '목록을 새로 불러온 뒤 다시 확인해 주세요.',
};

/** 진열 중단 실패를 화면 안내(문구·requestId)로 바꾼다. */
export function toHideFailure(error: unknown): LoadError {
  const apiError = toApiError(error);
  const base = getApiErrorMessage(apiError);
  const isBusinessError = apiError.status !== null && apiError.status < 500;
  let message = base;
  if (isBusinessError) {
    const guidance = ACTION_GUIDANCE[apiError.code];
    if (!apiError.message) message = FALLBACK_MESSAGES[apiError.code] ?? base;
    else if (guidance) message = `${base} ${guidance}`;
  }
  return { message, ...(apiError.requestId && { requestId: apiError.requestId }) };
}
