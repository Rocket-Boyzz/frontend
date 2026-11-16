import type { ProductCreateValues } from './productCreateForm';
import type { CategoryItem } from './productCreateTypes';
import {
  type AiJobError,
  type AnalysisAgentStatuses,
  IDEA_ANALYSIS_ERROR_CODES,
  type IdeaAnalysisResult,
} from './ideaAnalysisTypes';
import { categoryPathText } from './ideaAnalysisView';

/*
 * 1차 분석(SCR-017·018) 화면 문구와 값 변환. 화면이 계산하지 않는 값(가격·지수)은 응답 값을 그대로 옮기기만 한다.
 * 규칙: 참고 가격을 최종 가격으로 쓰지 않는다 · 키워드별로 따로 보이고 합친 점수를 만들지 않는다(AIR-014) ·
 * 트렌드는 상대 클릭 지수다(ADR-017) · 조회 실패·데이터 없음은 수치를 만들지 않는다(AC-04·AIR-013).
 */

const NUMBER_FORMATTER = new Intl.NumberFormat('ko-KR');

function formatWon(value: number): string {
  return `${NUMBER_FORMATTER.format(value)}원`;
}

/** 대분류(식품 고정)를 뺀 분류. SCR-019 불러온 결과 안내에 쓴다(Figma 50:400 "과자/떡/베이커리 > 스낵"). */
function categoryWithoutTop(path: readonly string[]): string {
  return categoryPathText(path.length > 1 ? path.slice(1) : path);
}

/**
 * 1차 결과를 SCR-019 입력칸 값으로 바꾼다(분류·키워드). 가격은 채우지 않는다(참고 가격 자동 확정 금지).
 * 분류 목록에 그 소분류가 없으면 분류를 비워 둔다(임의 분류 금지).
 */
export function toProductPrefill(
  result: IdeaAnalysisResult,
  categories: readonly CategoryItem[],
): Partial<ProductCreateValues> {
  const keywords = result.keywords.join(', ');
  const sub = categories.find((item) => item.depth === 3 && item.id === result.category.id);
  const mid =
    sub && categories.find((item) => item.depth === 2 && item.id === sub.parentCategoryId);
  if (!sub || !mid) return { keywords };
  return { midCategoryId: String(mid.id), subCategoryId: String(sub.id), keywords };
}

/** SCR-019 상단 안내(Figma 50:400). 가격 표본이 모자라면 가격 부분을 뺀다. */
export function loadedAnalysisNotice(result: IdeaAnalysisResult): string {
  const parts = [
    '1차 분석 결과를 불러왔어요',
    `한 줄 소개 “${result.oneLiner}”`,
    `분류 ${categoryWithoutTop(result.category.path)}`,
  ];
  if (result.priceStats?.status === 'ok') {
    parts.push(`카테고리 중앙값 ${formatWon(result.priceStats.medianPrice)}`);
  }
  return `${parts.join(' · ')}. 분석 결과로 가격을 자동 확정하지 않으니 테스트 가격을 직접 입력해 주세요.`;
}

const SAVED_AT_FORMATTER = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** 저장 시각 표기. Asia/Seoul 기준 "10월 28일 14:32". */
function formatSavedAt(savedAt: string): string {
  const parts = Object.fromEntries(
    SAVED_AT_FORMATTER.formatToParts(new Date(savedAt)).map((part) => [part.type, part.value]),
  );
  return `${parts.month}월 ${parts.day}일 ${parts.hour}:${parts.minute}`;
}

/** 임시 저장 안내(Figma 193:3854). */
export function draftSavedText(savedAt: string): string {
  return `임시 저장했어요 · ${formatSavedAt(savedAt)} · 상품 생성 도우미에서 이어서 작성할 수 있어요.`;
}

/**
 * SCR-019 임시 저장 안내. Figma에 이 상태 프레임이 없어 SCR-017 안내(193:3854)와 같은 말투로 정했다.
 * 대표 이미지는 브라우저에 남길 수 없어 저장하지 않는다는 점을 함께 알린다.
 */
export function productDraftSavedText(savedAt: string): string {
  return `임시 저장했어요 · ${formatSavedAt(savedAt)} · 이 브라우저에서 이어서 작성할 수 있어요. 대표 이미지는 저장되지 않아요.`;
}

/** 임시 저장한 값을 불러왔을 때 SCR-019 위 안내. 대표 이미지는 다시 올려야 한다. */
export function productDraftRestoredText(savedAt: string): string {
  return `임시 저장한 내용을 불러왔어요 · ${formatSavedAt(savedAt)}. 대표 이미지는 저장되지 않아 다시 올려 주세요.`;
}

/** 한 줄 소개가 비었을 때 입력 칸 아래 안내와 접수 오류(ONE_LINER_REQUIRED)가 함께 쓰는 문구. */
export const ONE_LINER_REQUIRED_MESSAGE = '한 줄 소개를 입력해야 분석을 시작할 수 있어요.';
/** 한 줄 소개가 200자를 넘어 접수가 거절됐을 때(400 INVALID_INPUT, 서버는 앞뒤 공백을 지운 뒤 센다). Figma에 없는 상태라 기존 말투로 정했다. */
export const ONE_LINER_TOO_LONG_MESSAGE =
  '한 줄 소개는 200자까지 입력할 수 있어요. 줄여서 다시 시도해 주세요.';
/** 작업 조회가 404일 때(보관 기간 지남·서버 재시작). 이어 조회하던 작업이 없는 경우다. Figma에 없는 상태라 기존 말투로 정했다. */
export const JOB_NOT_FOUND_MESSAGE =
  '진행 중이던 분석을 찾을 수 없어요. 보관 기간이 지났을 수 있어요. 다시 시도하거나, 분석 없이 상품 페이지를 바로 만들 수 있어요.';
/** 작업 조회가 403 FORBIDDEN_COMPANY일 때(다른 기업의 작업). Figma에 없는 상태라 기존 말투로 정했다. */
export const FORBIDDEN_COMPANY_MESSAGE =
  '이 분석은 현재 계정으로 볼 수 없어요. 다시 시도하거나, 분석 없이 상품 페이지를 바로 만들 수 있어요.';

/** 분류 불가 문구(Figma 992:9270). 위 범위 안내 박스의 분류 개수(5개)와 맞춘다(ROC-343). */
export const CATEGORY_UNMAPPED_MESSAGE =
  '분류할 수 없어요. 위 5개 분류에 맞는 소분류를 찾지 못했어요. 한 줄 소개를 고쳐 다시 시도해 주세요.';
/** 네이버 조회 결과를 받기로 한 시간 안에 받지 못해 작업이 끝났을 때(WAIT_EXPIRED). Figma에 없는 상태라 기존 말투로 정했다. */
export const WAIT_EXPIRED_MESSAGE =
  '네이버 조회 결과를 제때 받지 못해 분석을 끝내지 못했어요. 다시 시도하거나, 분석 없이 상품 페이지를 바로 만들 수 있어요.';
export const INTERNAL_ERROR_MESSAGE =
  '서버에서 문제가 생겨 분석을 끝내지 못했어요. 잠시 후 다시 시도해 주세요.';
export const IDEA_ANALYSIS_FALLBACK_MESSAGE =
  '1차 분석을 끝내지 못했어요. 잠시 후 다시 시도해 주세요.';

function isOneLinerFieldError(error: AiJobError): boolean {
  const fields = error.details?.fields;
  return Array.isArray(fields) && fields.some((item) => item?.field === 'oneLiner');
}

/**
 * 작업 FAILED·접수 실패·작업 조회 오류의 문구. 코드별 고정 문구가 없는 오류(AI_UNAVAILABLE·AI_BUDGET_EXCEEDED·401·403 등)는
 * 서버 message를 그대로 쓴다.
 */
export function ideaErrorMessage(error: AiJobError): string {
  switch (error.code) {
    case IDEA_ANALYSIS_ERROR_CODES.oneLinerRequired:
      return ONE_LINER_REQUIRED_MESSAGE;
    case IDEA_ANALYSIS_ERROR_CODES.invalidInput:
      return isOneLinerFieldError(error) ? ONE_LINER_TOO_LONG_MESSAGE : error.message;
    case IDEA_ANALYSIS_ERROR_CODES.jobNotFound:
      return JOB_NOT_FOUND_MESSAGE;
    case IDEA_ANALYSIS_ERROR_CODES.forbiddenCompany:
      return FORBIDDEN_COMPANY_MESSAGE;
    case IDEA_ANALYSIS_ERROR_CODES.categoryUnmapped:
      return CATEGORY_UNMAPPED_MESSAGE;
    case IDEA_ANALYSIS_ERROR_CODES.waitExpired:
      return WAIT_EXPIRED_MESSAGE;
    case IDEA_ANALYSIS_ERROR_CODES.internalError:
      return INTERNAL_ERROR_MESSAGE;
    default:
      return error.message || IDEA_ANALYSIS_FALLBACK_MESSAGE;
  }
}

/**
 * 분석 중 단계 표시. 서버는 작업 전체 상태(CREATED·RUNNING)만 주고 단계별 상태는 주지 않는다.
 * 어느 단계까지 끝났는지 알 수 없으므로 "완료"로 바꾸지 않는다: 접수만 된 CREATED는 모두 대기, RUNNING은 모두 진행 중이다.
 * (Figma 171:3105는 분류 완료·가격 진행 중으로 그리지만 실제 API로는 알 수 없는 값이다.)
 */
export function agentStatusesForRunning(jobStatus: 'CREATED' | 'RUNNING'): AnalysisAgentStatuses {
  const status = jobStatus === 'RUNNING' ? 'running' : 'waiting';
  return { category: status, price: status, trend: status };
}

/**
 * 실패했을 때 단계 표시. 분류 불가는 Figma 171:3352(분류 오류·나머지 건너뜀)를 따른다.
 * 네이버 조회 결과를 기다리다 끝난 WAIT_EXPIRED는 앞 두 단계가 끝난 뒤라 트렌드만 오류로 둔다.
 * 그 밖의 오류는 어느 단계인지 알 수 없어 대기로 둔다.
 */
export function agentStatusesForError(code: string): AnalysisAgentStatuses {
  switch (code) {
    case IDEA_ANALYSIS_ERROR_CODES.categoryUnmapped:
      return { category: 'error', price: 'skipped', trend: 'skipped' };
    case IDEA_ANALYSIS_ERROR_CODES.waitExpired:
      return { category: 'done', price: 'done', trend: 'error' };
    default:
      return { category: 'waiting', price: 'waiting', trend: 'waiting' };
  }
}
