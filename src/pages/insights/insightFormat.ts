import { formatRate, formatRatioNumber } from '../dashboard/dashboardFormat';
import { isSmallTrendPoint } from '../dashboard/dashboardGroups';
import type { DashboardPeriod, ProductMetrics } from '../dashboard/dashboardTypes';
import type {
  AiJobStatus,
  InsightChecks,
  InsightEvidence,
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

/**
 * 고른 상품·기간에 수집된 반응이 있는지. core가 모두 0이면 소표본이 아니라 "데이터 없음"으로 다룬다(NO_DATA).
 * ROC-57의 hasCollectedData와 같은 규칙이다. 두 작업이 develop에 모이면 그쪽으로 합친다.
 */
export function hasCollectedDataCore(core: ProductMetrics['core']): boolean {
  return core.views + core.purchases + core.uniqueViewers + core.uniqueBuyers > 0;
}

/**
 * 고른 상품·기간 전체가 소표본(고유 조회자 30명 미만)인지. 응답 core.smallSample을 먼저 쓰고, 없을 때만 화면이 판단한다.
 * 규칙·기준값은 추이 칸 소표본(isSmallTrendPoint)과 같다. ROC-57이 develop에 모이면 그쪽 isSmallSample로 바꾼다.
 * 소표본이어도 리포트 생성은 막지 않는다(ADR-039 제안). 화면은 표본이 적다는 것만 알린다.
 */
export function isSmallSampleCore(
  core: Pick<ProductMetrics['core'], 'uniqueViewers' | 'smallSample'>,
): boolean {
  return isSmallTrendPoint(core);
}

/**
 * 근거 지표 값(Figma 119:2397). unit으로 표기를 정한다: count는 단위 없는 숫자("214"),
 * rate는 대시보드 % 표기("33.2%", 0·1도 "0.0%"·"100.0%"), times는 대시보드 배수의 숫자 부분("1.51", 단위는 지표 이름의 "(배)", Figma 119:2397).
 * unit이 없거나 모르는 값이면 단위를 추측하지 않고 숫자를 그대로 보인다.
 */
export function formatEvidenceValue({
  value,
  unit,
}: Pick<InsightEvidence, 'value' | 'unit'>): string {
  switch (unit) {
    case 'count':
      return NUMBER.format(value);
    case 'rate':
      return formatRate(value);
    case 'times':
      return formatRatioNumber(value);
    default:
      return String(value);
  }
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

/** 명세(§11)의 필수 검사. 하나라도 없거나 pass가 아니면 미통과다. */
const REQUIRED_CHECKS: readonly (keyof InsightChecks)[] = [
  'schema',
  'numbers',
  'bannedPhrases',
  'smallSample',
];

/**
 * 인사이트를 그려도 되는지(AIR-006). 필수 검사 4개가 모두 pass여야 하고, checks가 없으면 미통과다.
 * 판정 일치(judgement)는 명세에 없는 선택 검사라, 있을 때만 pass인지 본다.
 */
export function isInsightVerified(result: InsightResult): boolean {
  const checks: Partial<InsightChecks> | undefined = result.checks;
  if (!checks) return false;
  const requiredPass = REQUIRED_CHECKS.every((key) => checks[key] === 'pass');
  return requiredPass && (checks.judgement === undefined || checks.judgement === 'pass');
}

export type InsightFailureKind = 'failed' | 'paused' | 'noData';

/**
 * 오류 코드별 안내. AI_BUDGET_EXCEEDED는 생성 일시 중단(재시도 없음), NO_DATA는 "아직 수집된 반응이 없습니다.",
 * 그 밖(INSIGHT_VALIDATION_FAILED·AI_UNAVAILABLE·모르는 코드)은 실행 ID·재시도·대시보드 경로(AC-12).
 */
export function failureKind(code: string): InsightFailureKind {
  if (code === 'AI_BUDGET_EXCEEDED') return 'paused';
  if (code === 'NO_DATA') return 'noData';
  return 'failed';
}

/**
 * 생성 중 단계 표시(Figma 122:2946)의 현재 단계. 작업 상태에 세부 단계가 없어 CREATED는 1단계,
 * RUNNING은 2단계(리포트 문장 작성)를 현재로 둔다.
 */
export function runningStepIndex(status: Extract<AiJobStatus, 'CREATED' | 'RUNNING'>): number {
  return status === 'CREATED' ? 0 : 1;
}

/** 실행 ID(traceId). 작업 응답 → 완료 결과 → 오류 details 순서로 찾는다. */
export function traceIdOf(job: InsightJob): string | undefined {
  return job.traceId ?? job.result?.traceId ?? job.error?.details?.traceId;
}
