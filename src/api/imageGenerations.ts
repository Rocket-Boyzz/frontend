import type {
  ImageGenerationAccepted,
  ImageGenerationJob,
  ImageGenerationJobResult,
  ImageGenerationRequest,
} from '../pages/biz/imageGenerationTypes';
import type { ImageGenerationApi } from '../pages/biz/useImageGeneration';
import { aiJobPath, isAiJobStatus, readAiJobError } from './aiJobs';
import { unexpectedResponseError } from './apiError';
import { getJson, postJson } from './client';
import { isNonEmptyString, isRecord } from './metricsGuards';

/*
 * 대표 이미지 AI 생성 API(backend ImageGenerationController·AiJobController, ROC-303). 기업만 부른다.
 * 접수 POST /product-image-generations
 * - 본문: generationGroupId(uuid), name, categoryId(소분류 정수), keyFeatures(문자열), 선택 keywords(최대 10).
 * - 202 `{ jobId, type: "image_draft", status, statusUrl, attemptNo, remainingRetries }`. status가 이미 FAILED일 수 있다.
 * - 오류: 400 REQUIRED_FIELD_MISSING·INVALID_INPUT·TOO_MANY_KEYWORDS · 401 · 403
 *   · 409 IMAGE_GENERATION_LIMIT(그룹당 3번) · 409 IMAGE_INPUT_UNCHANGED(직전 완료와 같은 입력) · 409 IMAGE_GENERATION_IN_PROGRESS
 *   · 429 IMAGE_GENERATION_DAILY_LIMIT(기업당 하루 20회) · 503 AI_UNAVAILABLE·AI_BUDGET_EXCEEDED.
 * 작업 조회 GET /ai-jobs/{jobId}: `{ jobId, type, status, traceId?, createdAt?, result?, error? }`.
 * - 완료 result: `{ image: { id, url, mimeType }, style, check, attemptNo, remainingRetries }`. style·check는 읽지 않는다(사용자 결정).
 * - 실패(FAILED)는 200 응답의 error다(IMAGE_GENERATION_FAILED·RESULT_EXPIRED·UPLOAD_FAILED).
 * 적용은 수정본 저장의 mainProductImageId에 image.id를 넣는 것이다(별도 API 없음).
 */

export const IMAGE_GENERATIONS_PATH = '/product-image-generations';

const IMAGE_GENERATION_TYPE = 'image_draft';

/** 비어 있는 키워드는 보내지 않는다. */
function toRequestBody(request: ImageGenerationRequest): ImageGenerationRequest {
  const { generationGroupId, name, categoryId, keyFeatures, keywords } = request;
  return {
    generationGroupId,
    name,
    categoryId,
    keyFeatures,
    ...(keywords && keywords.length > 0 && { keywords }),
  };
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function parseAccepted(data: unknown, status: number): ImageGenerationAccepted {
  if (
    !isRecord(data) ||
    !isNonEmptyString(data.jobId) ||
    data.type !== IMAGE_GENERATION_TYPE ||
    !isAiJobStatus(data.status) ||
    typeof data.statusUrl !== 'string' ||
    !isCount(data.attemptNo) ||
    !isCount(data.remainingRetries)
  ) {
    throw unexpectedResponseError(status);
  }
  return {
    jobId: data.jobId,
    type: IMAGE_GENERATION_TYPE,
    status: data.status,
    statusUrl: data.statusUrl,
    attemptNo: data.attemptNo,
    remainingRetries: data.remainingRetries,
  };
}

/** 완료 result에서 화면이 쓰는 값만 읽는다. 이미지 id·주소가 없으면 보여 줄 것이 없어 undefined다. */
function readResult(value: unknown): ImageGenerationJobResult | undefined {
  if (!isRecord(value) || !isRecord(value.image)) return undefined;
  const { image } = value;
  if (!isNonEmptyString(image.id) || !isNonEmptyString(image.url)) return undefined;
  if (!isCount(value.attemptNo) || !isCount(value.remainingRetries)) return undefined;
  return {
    image: {
      id: image.id,
      url: image.url,
      mimeType: typeof image.mimeType === 'string' ? image.mimeType : '',
    },
    attemptNo: value.attemptNo,
    remainingRetries: value.remainingRetries,
  };
}

function parseJob(data: unknown, status: number): ImageGenerationJob {
  if (
    !isRecord(data) ||
    !isNonEmptyString(data.jobId) ||
    data.type !== IMAGE_GENERATION_TYPE ||
    !isAiJobStatus(data.status) ||
    (data.traceId !== undefined && typeof data.traceId !== 'string') ||
    (data.createdAt !== undefined && typeof data.createdAt !== 'string')
  ) {
    throw unexpectedResponseError(status);
  }
  const job: ImageGenerationJob = {
    jobId: data.jobId,
    type: IMAGE_GENERATION_TYPE,
    status: data.status,
  };
  if (data.traceId !== undefined) job.traceId = data.traceId;
  if (data.createdAt !== undefined) job.createdAt = data.createdAt;

  if (data.status === 'COMPLETED') {
    // 보여 줄 이미지가 없거나 모양이 다르면 이미지를 지어낼 수 없어 오류로 본다.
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

/** 대표 이미지 생성을 접수한다(202). 결과는 작업 조회로 받는다. 자동으로 다시 보내지 않는다(작업이 둘 생기고 AI 비용이 든다). */
export function submitImageGeneration(
  request: ImageGenerationRequest,
): Promise<ImageGenerationAccepted> {
  return postJson(IMAGE_GENERATIONS_PATH, toRequestBody(request), parseAccepted);
}

/** 대표 이미지 생성 작업의 상태·결과를 조회한다. */
export function getImageGenerationJob(jobId: string): Promise<ImageGenerationJob> {
  return getJson(aiJobPath(jobId), parseJob);
}

/** 화면(useImageGeneration)이 쓰는 실제 API. */
export const imageGenerationApi: ImageGenerationApi = {
  submit: submitImageGeneration,
  getJob: getImageGenerationJob,
};
