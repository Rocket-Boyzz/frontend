import type { IdeaAnalysisResult } from '../pages/biz/ideaAnalysisTypes';
import { isRecord } from './metricsGuards';

/*
 * 1차 분석 결과(GET /ai-jobs/{jobId}의 result)의 모양 확인. 작업 조회 응답(ideaAnalyses.ts)과
 * 브라우저에 저장한 결과(pages/biz/ideaAnalysisStorage.ts)가 같은 확인을 쓴다.
 * 화면이 쓰는 필드만 확인한다. 다른 버전이 쓴 값이나 서버가 바꾼 모양이 화면을 깨뜨리지 않게 하려는 것이다.
 */

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

/**
 * 가격 참고가 지금 필드(중앙값·25%·75% 값, ROC-179)인지 확인한다. 가격 통계를 받지 못한 결과는 null이다.
 * 평균 기준 필드(avgPrice 등)로 저장된 이전 결과는 화면에 숫자를 그릴 수 없어 없는 것으로 본다.
 */
function isIdeaPriceStats(value: unknown): boolean {
  if (value === null) return true;
  if (!isRecord(value)) return false;
  if (value.status === 'insufficient') return true;
  return (
    value.status === 'ok' &&
    typeof value.medianPrice === 'number' &&
    typeof value.p25Price === 'number' &&
    typeof value.p75Price === 'number'
  );
}

/** 트렌드 해석(ROC-195 이후 모양)인지 확인한다. 이전 모양(trends[])은 화면이 읽을 수 없어 없는 것으로 본다. */
function isIdeaTrend(value: unknown): boolean {
  return (
    isRecord(value) &&
    Array.isArray(value.cards) &&
    Array.isArray(value.facts) &&
    isRecord(value.interpretation) &&
    Array.isArray(value.interpretation.insights) &&
    isRecord(value.period)
  );
}

/** 1차 분석 결과가 화면이 읽는 모양인지 확인한다. */
export function isIdeaAnalysisResult(value: unknown): value is IdeaAnalysisResult {
  if (!isRecord(value)) return false;
  const { category, priceStats, trend } = value;
  return (
    typeof value.oneLiner === 'string' &&
    isRecord(category) &&
    typeof category.id === 'number' &&
    isStringArray(category.path) &&
    Array.isArray(value.elements) &&
    isStringArray(value.keywords) &&
    isIdeaPriceStats(priceStats) &&
    (trend === undefined || isIdeaTrend(trend))
  );
}
