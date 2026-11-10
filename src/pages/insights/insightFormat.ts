import { formatPrice } from '../../components/shop/formatPrice';
import {
  formatPointDelta,
  formatRate,
  formatRatioTimes,
  MINUS,
} from '../dashboard/dashboardFormat';
import type { DashboardPeriod } from '../dashboard/dashboardTypes';
import type {
  InsightChecks,
  InsightEvidence,
  InsightEvidenceUnit,
  InsightJob,
  InsightResult,
} from './insightTypes';

/*
 * AI 인사이트 표기(ROC-61). 숫자는 대시보드 표기(dashboardFormat)를 다시 쓴다.
 */

const NUMBER = new Intl.NumberFormat('ko-KR');
const SEOUL_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const DAYS_PER_WEEK = 7;

/** 지표 이름 끝에 붙는 단위. `(%p)`가 `(%)`보다 먼저 맞아야 한다. */
const NAME_UNIT = /\s*\((%p|%|원|배)\)\s*$/;

/** 이름 끝 단위로 값을 표기한다. 비율은 퍼센트 값이다(17.7 = 17.7%). 자릿수·부호는 대시보드 규칙(dashboardFormat)을 쓴다. */
function formatByNameUnit(value: number, unit: string | undefined): string {
  switch (unit) {
    case '%':
      // formatRate는 부호를 쓰지 않아 음수는 빼기 부호를 직접 붙인다.
      return value < 0 ? `${MINUS}${formatRate(-value / 100)}` : formatRate(value / 100);
    case '%p':
      return formatPointDelta(value / 100, 0) ?? String(value);
    case '원':
      // 금액은 원 단위 정수다(api-convention). 소수가 오면 반올림해 표기한다.
      return formatPrice(Math.round(value));
    case '배':
      return formatRatioTimes(value);
    default:
      return NUMBER.format(value);
  }
}

/** (이전 모양) unit 필드로 값을 표기한다. count는 단위 없는 숫자, rate는 0~1 비율 %, times는 배수. */
function formatByLegacyUnit(value: number, unit: InsightEvidenceUnit): string {
  switch (unit) {
    case 'count':
      return NUMBER.format(value);
    case 'rate':
      return formatRate(value);
    case 'times':
      return formatRatioTimes(value);
  }
}

const LEGACY_UNITS: ReadonlySet<string> = new Set<InsightEvidenceUnit>(['count', 'rate', 'times']);

/**
 * 근거 지표 한 줄의 이름과 값(Figma Insight/Evidence Row 507:133, ROC-219).
 * 단위는 지표 이름 끝 `(%)`·`(원)`·`(배)`·`(%p)`가 정하고 없으면 개수다. Figma 행은 이름에 단위 접미사가 없고
 * 값에 단위가 붙으므로("가상 구매 전환율" 33.2%) 접미사는 이름에서 뗀다. 이름이 접미사뿐이면 그대로 둔다.
 * (이전 모양) unit 필드가 오면 이름은 그대로 두고 기존 표기를 쓴다. 모르는 unit은 없는 것으로 본다.
 */
export function formatEvidence({ metric, value, unit }: InsightEvidence): {
  label: string;
  value: string;
} {
  if (unit !== undefined && LEGACY_UNITS.has(unit)) {
    return { label: metric, value: formatByLegacyUnit(value, unit) };
  }
  const match = NAME_UNIT.exec(metric);
  const label = match ? metric.slice(0, match.index) : metric;
  return {
    label: label.trim() === '' ? metric : label,
    value: formatByNameUnit(value, match?.[1]),
  };
}

/** 리포트 기간 길이(Figma 245:3894 "3주"). 7일 단위면 주, 아니면 일 */
export function formatReportSpan({ from, to }: Pick<DashboardPeriod, 'from' | 'to'>): string {
  const days =
    Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS) + 1;
  return days % DAYS_PER_WEEK === 0 ? `${days / DAYS_PER_WEEK}주` : `${days}일`;
}

/** ISO UTC → Asia/Seoul "2026-10-26 09:12" */
export function formatGeneratedAt(iso: string): string {
  const seoul = new Date(Date.parse(iso) + SEOUL_OFFSET_MS).toISOString();
  return `${seoul.slice(0, 10)} ${seoul.slice(11, 16)}`;
}

/** 검사 이름(Figma 245:3917 푸터 순서) */
const CHECK_LABELS: readonly [keyof InsightChecks, string][] = [
  ['schema', '스키마'],
  ['numbers', '인용 수치'],
  ['bannedPhrases', '금지 표현'],
  ['smallSample', '소표본 근거'],
  ['judgement', '판정 일치'],
];

export function passedCheckLabels(checks: InsightChecks): string[] {
  return CHECK_LABELS.filter(([key]) => checks[key] === 'pass').map(([, label]) => label);
}

/** ai가 내는 검사 5개. 하나라도 없거나 pass가 아니면 미통과다(ADR-017). */
const REQUIRED_CHECKS: readonly (keyof InsightChecks)[] = [
  'schema',
  'numbers',
  'bannedPhrases',
  'smallSample',
  'judgement',
];

/** 인사이트를 그려도 되는지(AIR-006). 검사 5개가 모두 pass여야 하고, checks가 없으면 미통과다. */
export function isInsightVerified(result: InsightResult): boolean {
  const checks: Partial<InsightChecks> | undefined = result.checks;
  if (!checks) return false;
  return REQUIRED_CHECKS.every((key) => checks[key] === 'pass');
}

export type InsightFailureKind = 'failed' | 'paused' | 'noData';

/**
 * 오류 코드별 안내(ROC-220). AI_BUDGET_EXCEEDED는 생성 일시 중단(재시도 없음), NO_DATA는 표본 부족(데이터 없음) 안내,
 * 그 밖(INSIGHT_FAILED·이전 코드 INSIGHT_VALIDATION_FAILED·AI_UNAVAILABLE·모르는 코드)은 실행 ID·재시도·대시보드 경로(AC-12).
 */
export function failureKind(code: string): InsightFailureKind {
  if (code === 'AI_BUDGET_EXCEEDED') return 'paused';
  if (code === 'NO_DATA') return 'noData';
  return 'failed';
}

/**
 * 화면은 결과의 traceId·generatedAt을 읽는다. 지금 서버는 이 값을 결과 안이 아니라 작업 응답 최상위·기록 목록에 주므로
 * 그 값을 결과에 채운다. 결과 안에 이미 있는 값(이전 모양)은 그대로 둔다.
 */
export function withResultMeta(
  result: InsightResult,
  meta: { traceId?: string; generatedAt?: string },
): InsightResult {
  const traceId = result.traceId ?? meta.traceId;
  const generatedAt = result.generatedAt ?? meta.generatedAt;
  return {
    ...result,
    ...(traceId !== undefined && { traceId }),
    ...(generatedAt !== undefined && { generatedAt }),
  };
}

/** 실행 ID(traceId). 작업 응답 → 완료 결과(이전 모양) → 오류 details 순서로 찾는다. */
export function traceIdOf(job: InsightJob): string | undefined {
  return job.traceId ?? job.result?.traceId ?? job.error?.details?.traceId;
}
