import type {
  AiJobAccepted,
  AiJobError,
  AiJobStatus,
  IdeaAnalysisJob,
} from '../pages/biz/ideaAnalysisTypes';
import type { IdeaAnalysisApi } from '../pages/biz/useIdeaAnalysis';
import { unexpectedResponseError } from './apiError';
import { getJson, postJson } from './client';
import { isIdeaAnalysisResult } from './ideaAnalysisGuards';
import { isNonEmptyString, isRecord } from './metricsGuards';

/*
 * 1차 아이디어 분석 API(backend IdeaAnalysisController·AiJobController 기준, backend ADR 2026-11-04-idea-analysis). 기업만 부른다.
 * - POST /idea-analyses `{ oneLiner }`: 202 `{ jobId, type: "idea_analysis", status, statusUrl }`. 중복 요청은 서버가 막지 않는다.
 *   오류(앞에서 걸린 하나만 응답): 401·403(기업 아님) → 400 ONE_LINER_REQUIRED(비었음) → 400 INVALID_INPUT(200자 초과, details.fields)
 *   → 503 AI_UNAVAILABLE(AI 연결 실패·보낼 카테고리 없음) → 500 INTERNAL_ERROR.
 * - GET /ai-jobs/{jobId}: 2초마다 부른다(CLAUDE.md). 값이 없는 키는 빠진다.
 *   오류: 404 JOB_NOT_FOUND(없거나 보관 기간이 지남) · 403 FORBIDDEN_COMPANY(다른 기업의 작업) · 503 AI_UNAVAILABLE·504 AI_TIMEOUT
 *   (AI 조회 실패, 작업은 그대로라 다음 조회가 다시 시도한다).
 *   서버 AI의 WAITING(네이버 조회 대기)은 브라우저에 RUNNING으로만 보인다. 네이버 조회는 이 조회가 와야 이어 가므로 조회를 멈추면 안 된다.
 * 실패한 작업(FAILED)은 HTTP 오류가 아니라 200 응답의 error다(code: WAIT_EXPIRED·AI_UNAVAILABLE·CATEGORY_UNMAPPED·INTERNAL_ERROR 등).
 */

export const IDEA_ANALYSES_PATH = '/idea-analyses';
export const AI_JOBS_PATH = '/ai-jobs';

const IDEA_ANALYSIS_TYPE = 'idea_analysis';

/** 브라우저에 오는 작업 상태. 서버 AI의 WAITING은 RUNNING으로 바뀌어 오므로 여기에 없다. */
const AI_JOB_STATUSES: ReadonlySet<string> = new Set<AiJobStatus>([
  'CREATED',
  'RUNNING',
  'COMPLETED',
  'FAILED',
]);

function isAiJobStatus(value: unknown): value is AiJobStatus {
  return typeof value === 'string' && AI_JOB_STATUSES.has(value);
}

function parseAccepted(data: unknown, status: number): AiJobAccepted {
  if (
    !isRecord(data) ||
    !isNonEmptyString(data.jobId) ||
    data.type !== IDEA_ANALYSIS_TYPE ||
    !isAiJobStatus(data.status) ||
    typeof data.statusUrl !== 'string'
  ) {
    throw unexpectedResponseError(status);
  }
  return {
    jobId: data.jobId,
    type: IDEA_ANALYSIS_TYPE,
    status: data.status,
    statusUrl: data.statusUrl,
  };
}

/** 실패한 작업의 error. code가 없는 등 읽을 수 없으면 undefined(화면이 기본 문구를 쓴다). */
function readJobError(value: unknown): AiJobError | undefined {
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

function parseJob(data: unknown, status: number): IdeaAnalysisJob {
  if (
    !isRecord(data) ||
    !isNonEmptyString(data.jobId) ||
    data.type !== IDEA_ANALYSIS_TYPE ||
    !isAiJobStatus(data.status) ||
    (data.traceId !== undefined && typeof data.traceId !== 'string') ||
    (data.createdAt !== undefined && typeof data.createdAt !== 'string')
  ) {
    throw unexpectedResponseError(status);
  }
  const job: IdeaAnalysisJob = {
    jobId: data.jobId,
    type: IDEA_ANALYSIS_TYPE,
    status: data.status,
  };
  if (data.traceId !== undefined) job.traceId = data.traceId;
  if (data.createdAt !== undefined) job.createdAt = data.createdAt;

  if (data.status === 'COMPLETED') {
    // 보여 줄 결과가 없거나 모양이 다르면 숫자·문장을 지어낼 수 없어 오류로 본다.
    if (!isIdeaAnalysisResult(data.result)) throw unexpectedResponseError(status);
    job.result = data.result;
  }
  if (data.status === 'FAILED') {
    const error = readJobError(data.error);
    if (error) job.error = error;
  }
  return job;
}

/** 1차 분석을 접수한다(202). 결과는 작업 조회로 받는다. */
export function submitIdeaAnalysis(oneLiner: string): Promise<AiJobAccepted> {
  return postJson(IDEA_ANALYSES_PATH, { oneLiner }, parseAccepted);
}

/** 1차 분석 작업의 상태·결과를 조회한다. */
export function getIdeaAnalysisJob(jobId: string): Promise<IdeaAnalysisJob> {
  return getJson(`${AI_JOBS_PATH}/${encodeURIComponent(jobId)}`, parseJob);
}

/** 화면(useIdeaAnalysis)이 쓰는 실제 API. */
export const ideaAnalysisApi: IdeaAnalysisApi = {
  submit: submitIdeaAnalysis,
  getJob: getIdeaAnalysisJob,
};
