import { type ApiError, getApiErrorMessage, toApiError } from './apiError';
import { isNonEmptyString, isRecord } from './metricsGuards';
import type { AiJobError, AiJobStatus } from '../pages/biz/ideaAnalysisTypes';

/*
 * AI 비동기 작업(1차 분석·설명 초안·인사이트)이 함께 쓰는 규칙(api-convention "AI 비동기 작업", backend AiJobController).
 * 접수는 작업마다 다르고(202 + jobId), 결과는 모두 GET /ai-jobs/{jobId}로 받는다.
 */

export const AI_JOBS_PATH = '/ai-jobs';

/** 작업 조회 간격(제안값, CLAUDE.md·api-convention). */
export const AI_JOB_POLL_INTERVAL_MS = 2000;

/**
 * 폴링 상한(사용자 결정 2026-11-09, 인사이트·설명 초안). 접수 뒤 이 시간 안에 끝나지 않으면 조회를 멈추고 실패로 보인다.
 * 서버 쪽 보관 기간·AI 작업 시간 상한과 별개로 화면이 기다리는 한계다. 1차 분석에는 적용하지 않는다.
 */
export const AI_JOB_POLL_TIMEOUT_MS = 5 * 60 * 1000;

/** 지금부터 폴링 상한까지의 마감 시각(ms). 접수를 받은 직후에 구한다. */
export function startPollDeadline(): number {
  return Date.now() + AI_JOB_POLL_TIMEOUT_MS;
}

/** 폴링 마감 시각이 지났는지. */
export function isPollDeadlineReached(deadline: number): boolean {
  return Date.now() >= deadline;
}

/** 작업 조회 경로. */
export function aiJobPath(jobId: string): string {
  return `${AI_JOBS_PATH}/${encodeURIComponent(jobId)}`;
}

/** 브라우저에 오는 작업 상태. 서버 AI의 WAITING은 RUNNING으로 바뀌어 오므로 여기에 없다. */
const AI_JOB_STATUSES: ReadonlySet<string> = new Set<AiJobStatus>([
  'CREATED',
  'RUNNING',
  'COMPLETED',
  'FAILED',
]);

export function isAiJobStatus(value: unknown): value is AiJobStatus {
  return typeof value === 'string' && AI_JOB_STATUSES.has(value);
}

/** 실패한 작업의 error. code가 없는 등 읽을 수 없으면 undefined(화면이 기본 문구를 쓴다). */
export function readAiJobError(value: unknown): AiJobError | undefined {
  if (!isRecord(value) || !isNonEmptyString(value.code)) return undefined;
  const error: AiJobError = {
    code: value.code,
    message: typeof value.message === 'string' ? value.message : '',
  };
  if (typeof value.requestId === 'string') error.requestId = value.requestId;
  if (isRecord(value.details)) {
    // 화면이 실행 ID로 그대로 보이므로 문자열이 아닌 traceId는 버린다.
    const { traceId, ...rest } = value.details;
    error.details = typeof traceId === 'string' ? { ...rest, traceId } : rest;
  }
  return error;
}

/** FAILED인데 error가 없는 응답. 명세에 없는 경우라 화면 기본 문구를 쓰게 message를 비운다. */
export const UNKNOWN_JOB_ERROR: AiJobError = { code: 'UNKNOWN_ERROR', message: '' };

/** 작업 응답의 traceId를 오류에 붙여 화면이 실행 ID를 보이게 한다. 오류에 이미 있으면 그것을 쓴다. */
export function withTraceId(error: AiJobError, traceId: string | undefined): AiJobError {
  if (!traceId || error.details?.traceId) return error;
  return { ...error, details: { ...error.details, traceId } };
}

/**
 * 접수·조회 요청 자체가 실패했을 때(400·503·연결 실패)의 오류. 문구는 getApiErrorMessage 규칙을 따른다.
 * serverMessageCodes에 든 코드는 5xx여도 서버가 정한 문구를 그대로 쓴다(예: 503 AI_UNAVAILABLE).
 */
export function toAiJobError(
  error: unknown,
  serverMessageCodes: ReadonlySet<string> = new Set(),
): AiJobError {
  const apiError = toApiError(error);
  return {
    code: apiError.code,
    message: toMessage(apiError, serverMessageCodes),
    ...(apiError.requestId && { requestId: apiError.requestId }),
    ...(apiError.details && { details: apiError.details }),
  };
}

function toMessage(apiError: ApiError, serverMessageCodes: ReadonlySet<string>): string {
  if (serverMessageCodes.has(apiError.code) && apiError.message) return apiError.message;
  return getApiErrorMessage(apiError);
}
