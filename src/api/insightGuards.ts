import type { InsightResult } from '../pages/insights/insightTypes';
import { isRecord } from './metricsGuards';

/*
 * 인사이트 결과(GET /ai-jobs/{jobId}의 result, 생성 기록 상세 응답)의 모양 확인(ROC-62, ROC-219).
 * 전체를 오류로 다루는 경우는 result.insight가 객체가 아니거나 checks가 객체가 아닐 때뿐이다.
 * insight 안의 항목(conclusion·글 항목·next·evidence·charts)이 빠지거나 타입이 달라도 막지 않고 그대로 넘긴다.
 * 그런 항목은 화면이 항목 단위로 읽어(pages/insights/insightContent) 못 읽은 항목만 대체 문구로 그린다
 * (frontend ADR 2026-11-10-insight-result-item-fallback, 이전: 2026-11-09-insight-api-integration).
 * 검사 통과 여부(checks)는 모양만 보고, 그릴지는 화면이 isInsightVerified로 정한다.
 * evidence의 unit, 결과 안의 traceId·generatedAt은 이전 모양이라 확인하지 않고 그대로 둔다.
 */

/**
 * 인사이트 결과가 화면이 읽는 바깥 모양인지 확인한다. 통과해도 insight 안의 항목은 타입대로라고 믿을 수 없다.
 * 바깥 모양이 다르면 그릴 수 없어 오류로 다룬다.
 */
export function isInsightResult(value: unknown): value is InsightResult {
  return isRecord(value) && isRecord(value.insight) && isRecord(value.checks);
}
