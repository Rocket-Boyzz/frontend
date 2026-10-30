import { getApiErrorMessage, toApiError } from '../../api/apiError';
import type { LoadError } from './LoadErrorNotice';

/**
 * 조회 실패를 화면의 오류 상태로 바꾼다. 없으면 undefined(오류 아님).
 * API 모듈은 ApiError만 던지지만, TanStack Query의 error 타입이 Error라 unknown으로 받아 한 번 더 확인한다.
 * 문구 규칙(ADR 2026-10-29 가입·로그인 연동): 4xx 업무 오류는 서버 message, 연결 실패·5xx·형식 밖 응답은 다시 시도 문구.
 */
export function toLoadError(error: unknown): LoadError | undefined {
  if (!error) return undefined;
  const apiError = toApiError(error);
  return {
    message: getApiErrorMessage(apiError),
    ...(apiError.requestId && { requestId: apiError.requestId }),
  };
}
