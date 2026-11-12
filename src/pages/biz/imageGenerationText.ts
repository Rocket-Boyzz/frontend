import type { AiJobError } from './ideaAnalysisTypes';
import { IMAGE_INPUT_LIMITS, type ImageGenerationInputIssue } from './imageGenerationForm';

/*
 * 대표 이미지 AI 생성(ROC-306) 화면 문구와 오류 분류. 문구는 Figma "SCR-019 … 대표 이미지 AI 생성" 프레임과
 * 서버 계약(backend ErrorCode)의 message를 따른다. 서버가 message를 주면 그것을 먼저 쓴다.
 */

export const IMAGE_PHOTO_BUTTON_LABEL = '사진 올리기';
export const IMAGE_AI_BUTTON_LABEL = 'AI로 만들기';
export const IMAGE_AI_RUNNING_BUTTON_LABEL = '만드는 중…';
/** 항상 보이는 안내(TC-AIREG-022). 사진이 있든 없든 바꾸지 않는다. */
export const IMAGE_GUIDE_TEXT = '상품 정보(상품명·카테고리·특징·키워드)로 대표 이미지를 만듭니다.';
/** 필수값이 비어 AI로 만들기를 누를 수 없을 때 안내(Figma 필수값 비어 막힘). */
export const IMAGE_REQUIRED_TEXT = '상품명·소분류·핵심 특징을 입력하면 AI로 만들 수 있어요.';

/** AI 서버 입력 상한을 넘어 AI로 만들 수 없을 때 안내(Figma에 없음, 필수값 비어 막힘과 같은 자리·모양). */
export function imageInputIssueText(issue: ImageGenerationInputIssue): string {
  const { name, keyFeatures, keywordCount, keywordLength } = IMAGE_INPUT_LIMITS;
  switch (issue) {
    case 'required':
      return IMAGE_REQUIRED_TEXT;
    case 'name-too-long':
      return `상품명이 ${name}자를 넘어 AI로 만들 수 없어요. ${name}자 이내로 줄여 주세요.`;
    case 'key-features-too-long':
      return `핵심 특징이 ${keyFeatures}자를 넘어 AI로 만들 수 없어요. ${keyFeatures}자 이내로 줄여 주세요.`;
    case 'keywords-too-many':
      return `검색 키워드가 ${keywordCount}개를 넘어 AI로 만들 수 없어요. ${keywordCount}개 이내로 줄여 주세요.`;
    case 'keyword-too-long':
      return `검색 키워드는 하나에 ${keywordLength}자까지 AI로 만들 수 있어요. 긴 키워드를 줄여 주세요.`;
  }
}

export const IMAGE_AGENT_NAME = '대표 이미지 에이전트';
export const IMAGE_AGENT_RUNNING_DESCRIPTION =
  '상품 정보(상품명·카테고리·특징·키워드)로 대표 이미지를 만드는 중이에요.';
/** 화면 읽기 프로그램용 진행 알림. 영역은 늘 그려 두고 문구만 바꾼다. */
export const IMAGE_RUNNING_STATUS_TEXT = '대표 이미지를 만드는 중이에요.';
export const IMAGE_COMPLETED_STATUS_TEXT = '대표 이미지를 만들었어요. 적용하기 전에 확인해 주세요.';

export const IMAGE_RESULT_TITLE = 'AI가 만든 대표 이미지';
export const IMAGE_RESULT_IMAGE_ALT = 'AI가 만든 대표 이미지 미리보기';
export const IMAGE_RESULT_HINT = '적용하기 전에 이미지를 확인해 주세요.';
export const IMAGE_APPLY_LABEL = '적용';
/** 결과 카드 시도 번호. 그룹당 처음 1회 + 다시 만들기 2회라 최대 3번이다. */
export const IMAGE_MAX_ATTEMPTS = 3;

export function imageAttemptText(attemptNo: number): string {
  return `${attemptNo}번째 이미지 · 최대 ${IMAGE_MAX_ATTEMPTS}번까지`;
}

export function imageRetryLabel(remainingRetries: number): string {
  return `다시 만들기 (남은 ${remainingRetries}회)`;
}

/** 직전 완료 생성과 입력이 같아 다시 만들 수 없을 때(TC-AIREG-031, Figma 다시 만들기 막힘). */
export const IMAGE_INPUT_UNCHANGED_TEXT = '입력을 바꾸면 다시 만들 수 있습니다.';

/** 적용한 생성 이미지의 파일 줄(Figma 적용 후, Upload Box Filled). */
export const GENERATED_IMAGE_NAME = 'AI로 만든 대표 이미지';
export const GENERATED_IMAGE_META = 'AI로 만든 이미지';

/** 폴링 상한(5분, api/aiJobs.ts)에 걸렸을 때의 클라이언트 전용 오류 코드. 서버 코드가 아니다. */
export const IMAGE_GENERATION_POLL_TIMEOUT_CODE = 'IMAGE_GENERATION_POLL_TIMEOUT';

/** 서버가 정한 문구를 그대로 쓰는 코드(5xx여도 message를 보인다). */
export const IMAGE_SERVER_MESSAGE_CODES: ReadonlySet<string> = new Set([
  'AI_UNAVAILABLE',
  'AI_BUDGET_EXCEEDED',
  'IMAGE_GENERATION_LIMIT',
  'IMAGE_INPUT_UNCHANGED',
  'IMAGE_GENERATION_IN_PROGRESS',
  'IMAGE_GENERATION_DAILY_LIMIT',
]);

/**
 * 오류 종류. 종류에 따라 버튼 상태와 문구가 갈린다.
 * - limit: 그룹당 3번을 다 썼다(409). 다시 만들기·AI로 만들기를 모두 끈다.
 * - unchanged: 직전 완료 생성과 입력이 같다(409 또는 화면이 미리 막음). 입력을 바꾸면 다시 만들 수 있다.
 * - in-progress: 같은 기업의 생성이 아직 진행 중이다(409).
 * - daily-limit: 기업당 하루 20회를 다 썼다(429). AI로 만들기를 끈다.
 * - budget: AI 월 예산 상한에 닿았다(503 AI_BUDGET_EXCEEDED). AI로 만들기를 끈다(다시 시도해도 같다).
 * - unavailable: AI에 연결하지 못했다(503 AI_UNAVAILABLE). 다시 시도할 수 있다.
 * - failed: 그 밖의 실패(작업 FAILED, 입력 오류, 조회 오류, 시간 초과). 다시 시도할 수 있다.
 */
export type ImageGenerationErrorKind =
  'limit' | 'unchanged' | 'in-progress' | 'daily-limit' | 'budget' | 'unavailable' | 'failed';

const KIND_BY_CODE: Readonly<Record<string, ImageGenerationErrorKind>> = {
  IMAGE_GENERATION_LIMIT: 'limit',
  IMAGE_INPUT_UNCHANGED: 'unchanged',
  IMAGE_GENERATION_IN_PROGRESS: 'in-progress',
  IMAGE_GENERATION_DAILY_LIMIT: 'daily-limit',
  AI_BUDGET_EXCEEDED: 'budget',
  AI_UNAVAILABLE: 'unavailable',
};

export function imageGenerationErrorKind(code: string): ImageGenerationErrorKind {
  return KIND_BY_CODE[code] ?? 'failed';
}

/** 다시 시도해도 같은 오류라 AI로 만들기를 끄는 종류. */
export function isImageGenerationBlockedKind(kind: ImageGenerationErrorKind): boolean {
  return kind === 'limit' || kind === 'daily-limit' || kind === 'budget';
}

/** 안내 상자 색. 입력을 바꾸면 풀리거나 기다리면 되는 안내는 note, 나머지는 오류다. */
export function imageGenerationNoticeTone(kind: ImageGenerationErrorKind): 'note' | 'error' {
  return kind === 'unchanged' || kind === 'in-progress' ? 'note' : 'error';
}

const LIMIT_MESSAGE =
  '대표 이미지는 처음 만들기와 다시 만들기를 합쳐 최대 3번까지 만들 수 있습니다.';
const DAILY_LIMIT_MESSAGE =
  '오늘 만들 수 있는 대표 이미지 횟수를 모두 사용했습니다. 내일 다시 시도해 주세요.';
const IN_PROGRESS_MESSAGE = '대표 이미지를 만드는 중입니다. 잠시 후 결과를 확인해 주세요.';
const BUDGET_MESSAGE =
  '이번 달 AI 사용 한도에 도달해 지금은 AI로 대표 이미지를 만들 수 없어요. 사진을 직접 올려 주세요.';
const UNAVAILABLE_MESSAGE =
  '지금은 AI로 대표 이미지를 만들 수 없어요. 사진을 직접 올리거나 잠시 후 다시 시도해 주세요.';
const FAILED_MESSAGE =
  '대표 이미지를 만들지 못했어요. ‘AI로 만들기’를 다시 누르거나 사진을 직접 올려 주세요. 다시 만들기 횟수는 줄지 않아요.';

/** 작업이 FAILED로 끝났거나 폴링이 멈춘 경우. 서버 message는 영어·내부 문구일 수 있어 고정 문구를 쓴다. */
const JOB_FAILURE_CODES: ReadonlySet<string> = new Set([
  'IMAGE_GENERATION_FAILED',
  'RESULT_EXPIRED',
  'UPLOAD_FAILED',
  'UNKNOWN_ERROR',
  IMAGE_GENERATION_POLL_TIMEOUT_CODE,
]);

/** 안내 상자에 한 줄씩 보일 문구. 서버가 정한 문구가 있는 코드는 그 문구를 먼저 쓴다. */
export function imageGenerationNoticeLines(
  kind: ImageGenerationErrorKind,
  error: AiJobError,
): string[] {
  switch (kind) {
    case 'limit':
      return [
        error.message || LIMIT_MESSAGE,
        '마음에 드는 이미지를 적용하거나 사진을 직접 올려 주세요.',
      ];
    case 'unchanged':
      return [IMAGE_INPUT_UNCHANGED_TEXT];
    case 'in-progress':
      return [error.message || IN_PROGRESS_MESSAGE];
    case 'daily-limit':
      return [
        error.message || DAILY_LIMIT_MESSAGE,
        '지금은 ‘사진 올리기’로 대표 이미지를 올릴 수 있어요.',
      ];
    case 'budget':
      return [BUDGET_MESSAGE];
    case 'unavailable':
      return [UNAVAILABLE_MESSAGE];
    case 'failed':
      // 입력 오류(400)·권한 오류처럼 서버가 이유를 알려 준 경우는 그 문구를 보인다.
      return [JOB_FAILURE_CODES.has(error.code) || !error.message ? FAILED_MESSAGE : error.message];
  }
}
