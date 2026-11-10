import type {
  IntroDraftAccepted,
  IntroDraftHit,
  IntroDraftJob,
  IntroDraftJobResult,
  IntroDraftRequest,
} from '../pages/biz/introDraftTypes';
import type { IntroDraftApi } from '../pages/biz/useIntroDraft';
import { aiJobPath, isAiJobStatus, readAiJobError } from './aiJobs';
import { unexpectedResponseError } from './apiError';
import { getJson, postJson } from './client';
import { isNonEmptyString, isRecord } from './metricsGuards';

/*
 * 2차 설명 초안 API(backend IntroDraftController·AiJobController 기준). 기업만 부른다.
 * 접수 POST /intro-drafts
 * - 본문: 필수 name·categoryId(정수)·price(정수)·unitLabel·keyFeatures, 선택 description(AI는 쓰지 않음)·keywords(최대 10)·totalAmount.
 * - 202 `{ jobId, type: "intro_draft", status, statusUrl }`. status가 이미 FAILED일 수 있다.
 * - 오류(앞에서 걸린 하나만 응답): 400 REQUIRED_FIELD_MISSING(빠진 칸 모두, details.fields) · 400 INVALID_INPUT(details.fields)
 *   · 400 INVALID_TEST_PRICE · 400 TOO_MANY_KEYWORDS · 401 UNAUTHORIZED · 403 FORBIDDEN · 503 AI_UNAVAILABLE·AI_BUDGET_EXCEEDED · 504 AI_TIMEOUT.
 * 작업 조회 GET /ai-jobs/{jobId}: `{ jobId, type, status, traceId?, createdAt?, result?, error? }`, 값이 없으면 키가 빠진다.
 * - 완료 result: `{ attempts, description, productCheck: { result, hits: [{ type, text }] }, unknownNumbers }`.
 * - 실패(FAILED)는 HTTP 오류가 아니라 200 응답의 error다(보통 AI_UNAVAILABLE).
 * - 오류: 404 JOB_NOT_FOUND · 403 FORBIDDEN_COMPANY · 503·504(다음 조회가 다시 시도한다).
 */

export const INTRO_DRAFTS_PATH = '/intro-drafts';

const INTRO_DRAFT_TYPE = 'intro_draft';

/** 선택 값은 있을 때만 보낸다. 비어 있는 설명·키워드는 보내지 않는다. */
function toRequestBody(request: IntroDraftRequest): IntroDraftRequest {
  const { name, categoryId, price, unitLabel, keyFeatures, description, keywords, totalAmount } =
    request;
  return {
    name,
    categoryId,
    price,
    unitLabel,
    keyFeatures,
    ...(description && { description }),
    ...(keywords && keywords.length > 0 && { keywords }),
    ...(totalAmount !== undefined && { totalAmount }),
  };
}

function parseAccepted(data: unknown, status: number): IntroDraftAccepted {
  if (
    !isRecord(data) ||
    !isNonEmptyString(data.jobId) ||
    data.type !== INTRO_DRAFT_TYPE ||
    !isAiJobStatus(data.status) ||
    typeof data.statusUrl !== 'string'
  ) {
    throw unexpectedResponseError(status);
  }
  return {
    jobId: data.jobId,
    type: INTRO_DRAFT_TYPE,
    status: data.status,
    statusUrl: data.statusUrl,
  };
}

function readHit(value: unknown): IntroDraftHit | undefined {
  if (!isRecord(value) || !isNonEmptyString(value.text)) return undefined;
  return { type: typeof value.type === 'string' ? value.type : '', text: value.text };
}

/**
 * 완료 result를 화면이 읽는 모양으로 확인한다. 초안 문장이 없거나 검사 결과를 알 수 없으면 undefined다.
 * 검사 결과를 모르는 채로 초안을 채우면 "검사 통과"인지 알 수 없어 오류로 본다.
 */
function readResult(value: unknown): IntroDraftJobResult | undefined {
  if (!isRecord(value) || !isNonEmptyString(value.description)) return undefined;
  const { productCheck } = value;
  if (!isRecord(productCheck)) return undefined;
  if (productCheck.result !== 'pass' && productCheck.result !== 'fail') return undefined;
  const hits = Array.isArray(productCheck.hits)
    ? productCheck.hits.flatMap((hit) => readHit(hit) ?? [])
    : [];
  const unknownNumbers = Array.isArray(value.unknownNumbers)
    ? value.unknownNumbers.filter(isNonEmptyString)
    : [];
  return {
    ...(typeof value.attempts === 'number' && { attempts: value.attempts }),
    description: value.description,
    productCheck: { result: productCheck.result, hits },
    unknownNumbers,
  };
}

function parseJob(data: unknown, status: number): IntroDraftJob {
  if (
    !isRecord(data) ||
    !isNonEmptyString(data.jobId) ||
    data.type !== INTRO_DRAFT_TYPE ||
    !isAiJobStatus(data.status) ||
    (data.traceId !== undefined && typeof data.traceId !== 'string') ||
    (data.createdAt !== undefined && typeof data.createdAt !== 'string')
  ) {
    throw unexpectedResponseError(status);
  }
  const job: IntroDraftJob = {
    jobId: data.jobId,
    type: INTRO_DRAFT_TYPE,
    status: data.status,
  };
  if (data.traceId !== undefined) job.traceId = data.traceId;
  if (data.createdAt !== undefined) job.createdAt = data.createdAt;

  if (data.status === 'COMPLETED') {
    // 보여 줄 초안이 없거나 모양이 다르면 문장을 지어낼 수 없어 오류로 본다.
    const result = readResult(data.result);
    if (!result) throw unexpectedResponseError(status);
    job.result = result;
  }
  if (data.status === 'FAILED') {
    const error = readAiJobError(data.error);
    if (error) job.error = error;
  }
  return job;
}

/** 설명 초안을 접수한다(202). 결과는 작업 조회로 받는다. 자동으로 다시 보내지 않는다(작업이 둘 생기고 AI 비용이 든다). */
export function submitIntroDraft(request: IntroDraftRequest): Promise<IntroDraftAccepted> {
  return postJson(INTRO_DRAFTS_PATH, toRequestBody(request), parseAccepted);
}

/** 설명 초안 작업의 상태·결과를 조회한다. */
export function getIntroDraftJob(jobId: string): Promise<IntroDraftJob> {
  return getJson(aiJobPath(jobId), parseJob);
}

/** 화면(useIntroDraft)이 쓰는 실제 API. */
export const introDraftApi: IntroDraftApi = {
  submit: submitIntroDraft,
  getJob: getIntroDraftJob,
};
