import type { ApiError } from './apiError';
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

/** 응답이 없거나 게이트웨이가 대신 낸 오류라 서버가 요청을 처리했는지 알 수 없는 상태 코드. */
const GATEWAY_STATUSES: ReadonlySet<number> = new Set([502, 503, 504]);

/**
 * 요청 결과를 알 수 없는지(연결 실패·시간 초과·게이트웨이 오류).
 * 이때만 같은 키로 다시 보내 처음 요청과 같은 요청임을 알린다. 서버가 응답한 4xx·500은 롤백된 오류라 새 키를 쓴다.
 */
export function isResponseLost(error: ApiError): boolean {
  return error.status === null || GATEWAY_STATUSES.has(error.status);
}
