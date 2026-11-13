import { type ApiError, CLIENT_ERROR_CODES } from './apiError';

/*
 * 브라우저가 서버로 보내는 쓰기 전송(행동 이벤트, 월드컵 우승 결과)이 같이 쓰는 재시도 규칙(ADR 2026-10-30-behavior-event-delivery).
 * 임시 큐에 쌓는 전송이 서로 다른 규칙을 갖지 않도록 한 곳에 둔다.
 */

/** 처음 보낸 뒤 다시 보내기 전 대기 시간(ms). 길이가 재시도 횟수(최대 3회)다. */
export const RETRY_DELAYS_MS: readonly number[] = [1000, 2000, 4000];

/**
 * 재시도까지 실패한 뒤 전송을 쉬는 시간(ms). 429·503의 Retry-After가 이보다 길면 기다리지 않고 멈추며, 그 시간만큼 쉰다.
 */
export const STOP_COOLDOWN_MS = 30_000;

/** 임시 큐에 둔 지 이만큼 지난 전송 건은 보내지 않고 버린다(행동 이벤트·월드컵 결과 공통). 지표 기간과 맞지 않는 오래된 행동이 늦게 들어가지 않게 한다. */
export const MAX_EVENT_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const TOO_MANY_REQUESTS_STATUS = 429;

/** 다시 보내면 성공할 수 있는 실패: 연결 실패·시간 초과, 5xx, 429. */
export function isRetryable(error: ApiError): boolean {
  if (error.status === null) return error.code === CLIENT_ERROR_CODES.network;
  return error.status >= 500 || error.status === TOO_MANY_REQUESTS_STATUS;
}

/** 202인데 응답 모양만 틀렸으면 서버는 받은 것으로 본다. */
export function isAccepted(error: ApiError): boolean {
  return error.status !== null && error.status >= 200 && error.status < 300;
}
