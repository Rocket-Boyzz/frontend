import type { ProductCreateValues } from './productCreateForm';
import type { CategoryItem } from './productCreateTypes';
import {
  type AiJobError,
  type AnalysisAgentStatuses,
  IDEA_ANALYSIS_ERROR_CODES,
  type IdeaAnalysisResult,
  type IdeaPriceStats,
  type KeywordTrend,
} from './ideaAnalysisTypes';

/*
 * 1차 분석(SCR-017·018) 화면 문구와 값 변환. 화면이 계산하지 않는 값(가격·지수)은 응답 값을 그대로 옮기기만 한다.
 * 규칙: 참고 가격을 최종 가격으로 쓰지 않는다 · 키워드별로 따로 보이고 합친 점수를 만들지 않는다(AIR-014) ·
 * 트렌드는 상대 클릭 지수다(ADR-017) · 조회 실패·데이터 없음은 수치를 만들지 않는다(AC-04·AIR-013).
 */

const NUMBER_FORMATTER = new Intl.NumberFormat('ko-KR');
// 날짜 경계는 Asia/Seoul(api-convention). 예: 10/27
const MONTH_DAY_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Seoul',
  month: 'numeric',
  day: 'numeric',
});
const DAY_MS = 24 * 60 * 60 * 1000;
const DAYS_PER_WEEK = 7;

function formatWon(value: number): string {
  return `${NUMBER_FORMATTER.format(value)}원`;
}

/** "가공식품 > 간편조리식품 > 컵밥" */
export function categoryPathText(path: readonly string[]): string {
  return path.join(' > ');
}

/** 대분류(가공식품 고정)를 뺀 분류. SCR-019 불러온 결과 안내에 쓴다(Figma 50:400 "과자/떡/베이커리 > 스낵"). */
function categoryWithoutTop(path: readonly string[]): string {
  return categoryPathText(path.length > 1 ? path.slice(1) : path);
}

export interface PriceKpi {
  label: string;
  value: string;
  description: string;
  /** 모바일 설명(Figma 172:3535: 갱신일 없음). */
  shortDescription: string;
}

/**
 * SCR-018 가격 참고 카드(Figma 172:3245·172:3553). 대표값은 중앙값, 범위는 25%~75% 값이다(공통 ADR-035).
 * 범위는 Figma 표기대로 "2,500 ~ 6,900원"처럼 물결 앞뒤를 띄운다.
 */
export function priceKpi(stats: IdeaPriceStats): PriceKpi {
  if (stats.status === 'insufficient') {
    const description = `같은 소분류 기존 상품이 ${stats.sampleCount}개뿐이라 계산하지 않았어요. 테스트 가격을 직접 정해 주세요.`;
    return {
      label: '가격 참고 정보',
      value: '산출 불가',
      description,
      shortDescription: description,
    };
  }
  const shortDescription = `25~75% ${NUMBER_FORMATTER.format(stats.p25Price)} ~ ${formatWon(stats.p75Price)} · 상품 ${stats.sampleCount}개`;
  const updated = MONTH_DAY_FORMATTER.format(new Date(stats.computedAt));
  return {
    label: '같은 소분류 중앙값',
    value: formatWon(stats.medianPrice),
    description: `${shortDescription} · ${updated} 갱신`,
    shortDescription,
  };
}

function weekCount(trend: KeywordTrend): number {
  if (trend.status === 'ok' && trend.weekly.length > 0) return trend.weekly.length;
  const days = (Date.parse(trend.period.endDate) - Date.parse(trend.period.startDate)) / DAY_MS;
  return Math.floor(days / DAYS_PER_WEEK) + 1;
}

/**
 * "조회 조건: 네이버 쇼핑인사이트 · 최근 8주 · 주 단위". 응답에 있는 출처·기간·단위만 쓴다.
 * Figma 172:3256의 조회 분류("식품 > 가공식품")는 응답에 없어 넣지 않았다(확인 필요).
 */
export function trendCondition(trend: KeywordTrend): string {
  return `조회 조건: ${trend.source} · 최근 ${weekCount(trend)}주 · 주 단위`;
}

const GENDER_LABELS: Readonly<Record<string, string>> = { 여: '여성', 남: '남성' };

export function genderLabel(group: string): string {
  return GENDER_LABELS[group] ?? group;
}

function quoted(keywords: readonly string[]): string {
  return keywords.map((keyword) => `‘${keyword}’`).join(', ');
}

/** 일부 키워드에 수치가 없을 때 키워드 영역 위 안내(Figma 172:3468). 모두 정상이면 없다. */
export function trendNotice(trends: readonly KeywordTrend[]): string | undefined {
  const failed = trends.filter((trend) => trend.status === 'failed').map((trend) => trend.keyword);
  const noData = trends.filter((trend) => trend.status === 'no_data').map((trend) => trend.keyword);
  const ok = trends.filter((trend) => trend.status === 'ok').map((trend) => trend.keyword);
  if (failed.length === 0 && noData.length === 0) return undefined;

  const sentences: string[] = [];
  if (failed.length > 0) sentences.push(`${quoted(failed)} 키워드 조회에 실패했어요.`);
  if (noData.length > 0) sentences.push(`${quoted(noData)} 키워드는 이 기간 데이터가 없어요.`);
  if (ok.length > 0) sentences.push(`${quoted(ok)} 결과만 먼저 보여 드려요.`);
  sentences.push(
    noData.length > 0
      ? `${failed.length > 0 ? '조회 실패·' : ''}데이터 없음 항목은 수치를 만들지 않아요.`
      : '실패한 항목은 수치를 만들지 않아요.',
  );
  return sentences.join(' ');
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
  if (result.priceStats.status === 'ok') {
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

/** 분류 불가 문구(Figma 171:3343). 그 밖의 오류는 서버 message를 그대로 쓴다. */
export const CATEGORY_UNMAPPED_MESSAGE =
  '분류할 수 없어요. 가공식품 안에서 맞는 소분류를 찾지 못했어요. 한 줄 소개를 고치거나 다시 시도해 주세요.';
export const IDEA_ANALYSIS_FALLBACK_MESSAGE =
  '1차 분석을 끝내지 못했어요. 잠시 후 다시 시도해 주세요.';

export function ideaErrorMessage(error: AiJobError): string {
  if (error.code === IDEA_ANALYSIS_ERROR_CODES.categoryUnmapped) return CATEGORY_UNMAPPED_MESSAGE;
  return error.message || IDEA_ANALYSIS_FALLBACK_MESSAGE;
}

/**
 * 실패했을 때 단계 표시. 분류 불가는 Figma 171:3352(분류 오류·나머지 건너뜀)를 따른다.
 * 트렌드 전체 실패는 앞 두 단계가 끝난 뒤라 트렌드만 오류로 둔다. 그 밖의 오류는 어느 단계인지 알 수 없어 대기로 둔다.
 */
export function agentStatusesForError(code: string): AnalysisAgentStatuses {
  switch (code) {
    case IDEA_ANALYSIS_ERROR_CODES.categoryUnmapped:
      return { category: 'error', price: 'skipped', trend: 'skipped' };
    case IDEA_ANALYSIS_ERROR_CODES.trendApiFailed:
      return { category: 'done', price: 'done', trend: 'error' };
    default:
      return { category: 'waiting', price: 'waiting', trend: 'waiting' };
  }
}
