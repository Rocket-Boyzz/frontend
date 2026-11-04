import { type ApiError, CLIENT_ERROR_CODES } from './apiError';
import { createUuidV4 } from '../utils/uuid';

/*
 * 쓰기 중복 방지 헤더(api-convention). 진열 요청(POST /product-drafts/{id}/submit)과 가상 주문이 쓴다.
 * 같은 키로 다시 보내면 서버가 처음 결과를 돌려주고, 업무 오류(4xx)를 받은 키의 기록은 서버가 롤백한다
 * (backend ADR product-review-submit-approve).
 */
export const IDEMPOTENCY_KEY_HEADER = 'Idempotency-Key';

/**
 * 헤더 값으로 쓸 키를 만든다. 서버는 값을 바꾸지 않고 ASCII 255자까지만 받으므로(한글 등은 400),
 * `접두어-uuid`처럼 ASCII로만 만든다. 예: `submit-3f2b6c1e-…`.
 */
export function createIdempotencyKey(prefix: string): string {
  return `${prefix}-${createUuidV4()}`;
}

/** 5xx(서버 내부 오류·게이트웨이 오류)의 하한. */
const SERVER_ERROR_MIN_STATUS = 500;

/**
 * 서버가 요청을 처리했는지(커밋했는지) 알 수 없는 상태인지.
 * - 응답을 못 받음(연결 실패·시간 초과): status가 null.
 * - 5xx(500 포함): 롤백됐을 수도, 커밋 뒤 응답만 실패했을 수도 있다.
 * - 2xx인데 응답 본문 모양이 틀림(UNEXPECTED_RESPONSE): 서버는 처리했지만 결과를 읽지 못했다.
 * 이때는 같은 키로 다시 보낸다. 롤백됐으면 다시 실행되고 커밋됐으면 처음 결과가 재생되므로 중복 심사가 생기지 않는다.
 * 서버가 업무 오류(4xx)로 응답했으면 그 키의 기록은 롤백되었으므로 결과를 아는 것이고, 새 키를 쓴다.
 */
export function isResultUnknown(error: ApiError): boolean {
  if (error.status === null) return true;
  if (error.status >= SERVER_ERROR_MIN_STATUS) return true;
  return error.code === CLIENT_ERROR_CODES.unexpectedResponse && error.status < 300;
}
