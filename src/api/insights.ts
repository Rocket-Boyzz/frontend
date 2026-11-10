import type {
  AiError,
  AiJobAccepted,
  AiJobStatus,
  InsightHistoryItem,
  InsightHistoryList,
  InsightJob,
  InsightResult,
} from '../pages/insights/insightTypes';
import type { InsightHistoryApi } from '../pages/insights/useInsightHistory';
import type { InsightJobApi } from '../pages/insights/useInsightJob';
import { unexpectedResponseError } from './apiError';
import { getJson, postJson } from './client';
import { COMPANY_PRODUCTS_PATH } from './companyProducts';
import { AI_JOBS_PATH } from './ideaAnalyses';
import { isInsightResult } from './insightGuards';
import { isNonEmptyString, isRecord } from './metricsGuards';

/*
 * AI 인사이트 API(backend InsightController·InsightHistoryController·AiJobController 기준, backend ADR
 * 2026-11-04-insight-jobs·2026-11-05-insight-result-reuse·2026-11-06-insight-generation-times·2026-11-09-insight-history·
 * 2026-11-09-insight-failure-codes). 기업만 부른다.
 *
 * 접수 POST /company/products/{productId}/insights `{ from, to }`(YYYY-MM-DD, KST)
 * - 202 `{ jobId, type: "insight", status, statusUrl }`. 같은 기업·상품·기간의 진행 중 작업이 있으면 같은 jobId를 준다.
 * - 같은 날(KST) 같은 상품·기간에 완료 결과가 있으면 202 `status: "COMPLETED"` + `regenerableAt`이고 result는 없다.
 *   이때는 2초를 기다리지 않고 바로 작업 조회를 한 번 한다(useInsightJob).
 * - 오류: 403 FORBIDDEN·FORBIDDEN_COMPANY, 404 PRODUCT_NOT_FOUND, 400 INVALID_RANGE·INVALID_INPUT, 422 NO_DATA(고유 조회자 0명),
 *   503 AI_BUDGET_EXCEEDED·AI_UNAVAILABLE(보관소가 꽉 찬 경우 포함), 504 AI_TIMEOUT, 500 INTERNAL_ERROR.
 *
 * 작업 조회 GET /ai-jobs/{jobId}: `{ jobId, type, status, traceId?, createdAt, result?, error?, generatedAt?, regenerableAt?, insightId? }`
 * - 값이 없으면 키가 빠진다. generatedAt·regenerableAt·insightId는 완료한 인사이트에만 있고, 결과 안이 아니라 최상위에 있다.
 * - 실패(FAILED)는 HTTP 오류가 아니라 200 응답의 error다. code는 NO_DATA(표본 부족)와 INSIGHT_FAILED(그 외 전부) 두 가지다.
 *   message는 서버가 정한 한글 문장이다. 이전 코드(INSIGHT_VALIDATION_FAILED·AI_UNAVAILABLE)도 받는다.
 * - 오류: 404 JOB_NOT_FOUND(보관 24시간이 지났거나 서버가 다시 떴음), 403 FORBIDDEN_COMPANY, 503 AI_UNAVAILABLE·504 AI_TIMEOUT
 *   (AI 조회 실패. 작업은 그대로라 다음 조회가 다시 시도한다).
 *
 * 생성 기록 목록 GET /company/products/{productId}/insights?from=&to=
 * - 200 `{ from, to, items: [{ id, generatedAt, traceId? }], canCreateToday, regenerableAt? }`. 같은 기간의 완료 리포트만 최신순이다.
 * 생성 기록 상세 GET /company/products/{productId}/insights/{insightId}
 * - 200 본문은 저장된 결과 JSON 그대로다(작업 조회 result와 같은 모양, 감싸지 않음). 오류: 404 NOT_FOUND, 400 INVALID_INPUT.
 */

const INSIGHT_TYPE = 'insight';

const AI_JOB_STATUSES: ReadonlySet<string> = new Set<AiJobStatus>([
  'CREATED',
  'RUNNING',
  'COMPLETED',
  'FAILED',
]);

function isAiJobStatus(value: unknown): value is AiJobStatus {
  return typeof value === 'string' && AI_JOB_STATUSES.has(value);
}

function insightsPath(productId: string): string {
  return `${COMPANY_PRODUCTS_PATH}/${encodeURIComponent(productId)}/insights`;
}

/** 문자열이면 그 값, 아니면 undefined. 값이 없는 키는 응답에서 빠지므로 없는 것과 같게 본다. */
function optionalString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function parseAccepted(data: unknown, status: number): AiJobAccepted {
  if (
    !isRecord(data) ||
    !isNonEmptyString(data.jobId) ||
    data.type !== INSIGHT_TYPE ||
    !isAiJobStatus(data.status) ||
    typeof data.statusUrl !== 'string'
  ) {
    throw unexpectedResponseError(status);
  }
  const accepted: AiJobAccepted = {
    jobId: data.jobId,
    type: INSIGHT_TYPE,
    status: data.status,
    statusUrl: data.statusUrl,
  };
  const regenerableAt = optionalString(data.regenerableAt);
  if (regenerableAt !== undefined) accepted.regenerableAt = regenerableAt;
  return accepted;
}

/** 실패한 작업의 error. code를 읽을 수 없으면 undefined(화면이 기본 문구를 쓴다). */
function readJobError(value: unknown): AiError | undefined {
  if (!isRecord(value) || !isNonEmptyString(value.code)) return undefined;
  const error: AiError = {
    code: value.code,
    message: typeof value.message === 'string' ? value.message : '',
  };
  const requestId = optionalString(value.requestId);
  if (requestId !== undefined) error.requestId = requestId;
  if (isRecord(value.details)) {
    const { traceId, attempts } = value.details;
    const details: NonNullable<AiError['details']> = {};
    // 화면이 실행 ID·운영자 알림 안내로 그대로 쓰므로 모양이 다른 값은 버린다.
    if (typeof traceId === 'string') details.traceId = traceId;
    if (typeof attempts === 'number') details.attempts = attempts;
    if (Object.keys(details).length > 0) error.details = details;
  }
  return error;
}

const JOB_STRING_KEYS = [
  'traceId',
  'createdAt',
  'generatedAt',
  'regenerableAt',
  'insightId',
] as const;

function parseJob(data: unknown, status: number): InsightJob {
  if (
    !isRecord(data) ||
    !isNonEmptyString(data.jobId) ||
    data.type !== INSIGHT_TYPE ||
    !isNonEmptyString(data.status)
  ) {
    throw unexpectedResponseError(status);
  }
  // 모르는 상태는 실패로 본다(화면이 일반 실패 문구를 보인다).
  const jobStatus: AiJobStatus = isAiJobStatus(data.status) ? data.status : 'FAILED';
  const job: InsightJob = { jobId: data.jobId, type: INSIGHT_TYPE, status: jobStatus };
  for (const key of JOB_STRING_KEYS) {
    const value = optionalString(data[key]);
    if (value !== undefined) job[key] = value;
  }

  if (jobStatus === 'COMPLETED') {
    // 보여 줄 결과가 없거나 모양이 다르면 문장·숫자를 지어낼 수 없어 오류로 본다.
    if (!isInsightResult(data.result)) throw unexpectedResponseError(status);
    job.result = data.result;
  }
  if (jobStatus === 'FAILED') {
    const error = readJobError(data.error);
    if (error) job.error = error;
  }
  return job;
}

function parseHistoryItem(value: unknown): InsightHistoryItem | undefined {
  if (!isRecord(value) || !isNonEmptyString(value.id) || !isNonEmptyString(value.generatedAt)) {
    return undefined;
  }
  const item: InsightHistoryItem = { id: value.id, generatedAt: value.generatedAt };
  const traceId = optionalString(value.traceId);
  if (traceId !== undefined) item.traceId = traceId;
  return item;
}

function parseHistoryList(data: unknown, status: number): InsightHistoryList {
  if (!isRecord(data) || !Array.isArray(data.items)) throw unexpectedResponseError(status);
  const list: InsightHistoryList = {
    // 읽을 수 없는 기록은 고를 수도 불러올 수도 없어 건너뛴다.
    items: data.items.flatMap((item) => parseHistoryItem(item) ?? []),
    // 새로 만들기 버튼 상태는 이 값만 따른다(ROC-222). 값이 없으면 막지 않는 쪽으로 읽는다(서버가 같은 날 결과를 다시 써서 중복 생성되지 않는다).
    canCreateToday: data.canCreateToday !== false,
  };
  const regenerableAt = optionalString(data.regenerableAt);
  if (regenerableAt !== undefined) list.regenerableAt = regenerableAt;
  return list;
}

function parseResult(data: unknown, status: number): InsightResult {
  if (!isInsightResult(data)) throw unexpectedResponseError(status);
  return data;
}

/** 인사이트를 접수한다(202). 결과는 작업 조회로 받는다. */
export function submitInsight(request: {
  productId: string;
  period: { from: string; to: string };
}): Promise<AiJobAccepted> {
  const { from, to } = request.period;
  return postJson(insightsPath(request.productId), { from, to }, parseAccepted);
}

/** 인사이트 작업의 상태·결과를 조회한다. */
export function getInsightJob(jobId: string): Promise<InsightJob> {
  return getJson(`${AI_JOBS_PATH}/${encodeURIComponent(jobId)}`, parseJob);
}

/** 고른 기간의 생성 기록 목록(최신순)을 조회한다. */
export function listInsights(request: {
  productId: string;
  period: { from: string; to: string };
}): Promise<InsightHistoryList> {
  const params = new URLSearchParams({ from: request.period.from, to: request.period.to });
  return getJson(`${insightsPath(request.productId)}?${params.toString()}`, parseHistoryList);
}

/** 저장된 리포트 하나를 조회한다. */
export function getInsight(request: {
  productId: string;
  insightId: string;
}): Promise<InsightResult> {
  return getJson(
    `${insightsPath(request.productId)}/${encodeURIComponent(request.insightId)}`,
    parseResult,
  );
}

/** 화면(useInsightJob)이 쓰는 실제 API. */
export const insightJobApi: InsightJobApi = {
  submit: submitInsight,
  getJob: getInsightJob,
};

/** 화면(useInsightHistory)이 쓰는 실제 API. */
export const insightHistoryApi: InsightHistoryApi = {
  list: listInsights,
  get: getInsight,
};
