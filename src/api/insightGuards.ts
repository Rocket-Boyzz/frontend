import type { InsightResult } from '../pages/insights/insightTypes';
import { isRecord } from './metricsGuards';

/*
 * 인사이트 결과(GET /ai-jobs/{jobId}의 result, 생성 기록 상세 응답)의 모양 확인(ROC-62).
 * 화면이 읽는 필드만 확인한다. 검사 통과 여부(checks)는 모양만 보고, 그릴지는 화면이 isInsightVerified로 정한다.
 * evidence의 unit, 결과 안의 traceId·generatedAt은 이전 모양이라 확인하지 않고 그대로 둔다.
 */

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isEvidence(value: unknown): boolean {
  return isRecord(value) && typeof value.metric === 'string' && Number.isFinite(value.value);
}

const TEXT_FIELDS = ['conclusion', 'summary', 'target', 'improve', 'limit', 'risk'] as const;

function isInsight(value: unknown): boolean {
  return (
    isRecord(value) &&
    TEXT_FIELDS.every((field) => typeof value[field] === 'string') &&
    Array.isArray(value.evidence) &&
    value.evidence.every(isEvidence) &&
    isStringArray(value.next)
  );
}

/** 인사이트 결과가 화면이 읽는 모양인지 확인한다. 모양이 다르면 문장·숫자를 지어낼 수 없어 오류로 다룬다. */
export function isInsightResult(value: unknown): value is InsightResult {
  return isRecord(value) && isInsight(value.insight) && isRecord(value.checks);
}
