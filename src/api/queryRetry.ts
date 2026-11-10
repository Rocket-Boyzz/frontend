import { ApiError, CLIENT_ERROR_CODES } from './apiError';

/** 연결 실패·5xx일 때 처음 요청 뒤 더 보내는 최대 횟수. */
export const MAX_QUERY_RETRIES = 2;

/**
 * TanStack Query 조회의 다시 시도 여부(defaultOptions.queries.retry, ROC-32).
 * - 4xx(없는 상품 404, 권한 403 등)는 다시 보내도 결과가 같으므로 바로 오류·안내 화면을 보인다.
 *   401은 apiClient가 이미 토큰을 갱신해 한 번 다시 보냈다.
 * - 시간 초과는 다시 시도하지 않는다. 요청마다 10초(apiClient timeout)라 다시 보내면 30초 넘게 '불러오는 중'만 보인다.
 * - 연결 실패·5xx는 일시적일 수 있어 MAX_QUERY_RETRIES번까지 다시 보낸다(간격은 TanStack Query 기본 지수 대기).
 * - 성공 응답의 형식 오류, ApiError가 아닌 오류는 다시 보내도 같아 다시 시도하지 않는다.
 */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_QUERY_RETRIES || !(error instanceof ApiError)) return false;
  if (error.status === null) return error.code === CLIENT_ERROR_CODES.network && !error.isTimeout;
  return error.status >= 500;
}
