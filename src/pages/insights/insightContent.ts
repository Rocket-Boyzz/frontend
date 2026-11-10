import { isRecord } from '../../api/metricsGuards';
import type { InsightEvidence, InsightResult } from './insightTypes';

/*
 * 인사이트 결과 항목 읽기(공통 ADR-061, ROC-219). 서버는 항목이 빠지거나 타입이 다른 결과를 줄 수 있어
 * 화면은 항목마다 읽을 수 있는지 따로 보고, 못 읽은 항목만 대체 문구로 그린다(frontend ADR 2026-11-10-insight-result-item-fallback).
 * `result.insight`가 객체가 아니거나 checks가 없는 응답은 여기까지 오지 않는다(api/insightGuards가 전체 오류로 막는다).
 */

/** 읽은 항목. 못 읽었으면 ok: false로 두고 값을 지어내지 않는다. */
export type ContentField<T> = { ok: true; value: T } | { ok: false };

export interface InsightContent {
  /** 맨 위 한 줄 결론 */
  conclusion: ContentField<string>;
  /** 1 관심도·가상 구매 반응 */
  summary: ContentField<string>;
  /** 2 핵심 타깃 */
  target: ContentField<string>;
  /** 3 가격 개선 방향 */
  improve: ContentField<string>;
  /** 4 위험 요인 */
  risk: ContentField<string>;
  /** 5 표본 한계 */
  limit: ContentField<string>;
  /** 6 추가 검증 사항. 문자열이 아닌 항목은 뺀 나머지 */
  next: ContentField<string[]>;
  /** 근거 지표. 읽을 수 없는 줄은 뺀 나머지 */
  evidence: ContentField<InsightEvidence[]>;
  /** 어느 항목에 차트를 그릴지(isChartAllowed로 읽는다). 없으면 undefined */
  charts: unknown;
}

const failed = { ok: false } as const;

function readText(value: unknown): ContentField<string> {
  return typeof value === 'string' && value.trim() !== '' ? { ok: true, value } : failed;
}

function readNext(value: unknown): ContentField<string[]> {
  if (!Array.isArray(value)) return failed;
  const items = value.filter(
    (item): item is string => typeof item === 'string' && item.trim() !== '',
  );
  return items.length > 0 ? { ok: true, value: items } : failed;
}

function isEvidence(value: unknown): value is InsightEvidence {
  return (
    isRecord(value) &&
    typeof value.metric === 'string' &&
    value.metric.trim() !== '' &&
    typeof value.value === 'number' &&
    Number.isFinite(value.value)
  );
}

function readEvidence(value: unknown): ContentField<InsightEvidence[]> {
  if (!Array.isArray(value)) return failed;
  const rows = value.filter(isEvidence);
  return rows.length > 0 ? { ok: true, value: rows } : failed;
}

/** 결과의 항목을 하나씩 읽는다. 어떤 항목이 못 읽혀도 던지지 않는다. */
export function readInsightContent(result: InsightResult): InsightContent {
  // 타입은 모든 항목이 있다고 말하지만 서버 응답은 그렇지 않을 수 있어 unknown으로 다시 받는다.
  const insight: Record<string, unknown> = isRecord(result.insight) ? result.insight : {};
  return {
    conclusion: readText(insight.conclusion),
    summary: readText(insight.summary),
    target: readText(insight.target),
    improve: readText(insight.improve),
    risk: readText(insight.risk),
    limit: readText(insight.limit),
    next: readNext(insight.next),
    evidence: readEvidence(insight.evidence),
    charts: insight.charts,
  };
}

/** 한 줄 결론 문장. 못 읽었으면 undefined(결론 카드가 그 자리만 대체 문구로 둔다). */
export function conclusionOf(result: InsightResult): string | undefined {
  const { conclusion } = readInsightContent(result);
  return conclusion.ok ? conclusion.value : undefined;
}

export type ChartKey = 'summary' | 'target' | 'improve' | 'risk' | 'limit';

/**
 * 그 항목에 차트를 그려도 되는지. charts[key]가 false일 때만 그리지 않는다.
 * charts가 없거나 객체가 아닌 이전 저장 결과, 객체인데 키가 빠졌거나 boolean이 아닌 키는 "없음"으로 보고
 * 이전 결과처럼 그린다(그릴 지표가 있을 때만 화면이 실제로 그린다).
 */
export function isChartAllowed(charts: unknown, key: ChartKey): boolean {
  return !(isRecord(charts) && charts[key] === false);
}
