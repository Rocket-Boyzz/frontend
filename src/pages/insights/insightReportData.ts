import { parseEmphasis } from './insightEmphasis';
import { formatPrice } from '../../components/shop/formatPrice';
import { SMALL_SAMPLE_MIN_VIEWERS, GENDER_LABEL, type Gender } from '../dashboard/dashboardGroups';
import {
  formatCount,
  formatRate,
  formatRatioTimes,
  formatWeekRange,
  weekNumber,
} from '../dashboard/dashboardFormat';
import type {
  ProductMetrics,
  ProposedDashboardMetrics,
  Ratio,
  SegmentMetric,
} from '../dashboard/dashboardTypes';

/*
 * SCR-023 AI 인사이트 v2(ROC-229, Figma 507:4691) 화면 값. 모두 지금 응답(지표 §10 + proposed, 인사이트 result)에 있는 값만 쓴다.
 * 수치는 서버 값을 그대로 옮기고 화면이 판정하지 않는다(판정 문구는 서버 판정 카드 judgements를 쓴다).
 */

const NUMBER = new Intl.NumberFormat('ko-KR');

/**
 * 한 줄 결론 나누기(2026-11-05 회의: AI 결론은 최대 2문장, 첫 문장이 제목·나머지가 설명).
 * 문장 끝(. ! ? 뒤 공백)에서 처음 한 번만 나눈다. "33.2%"처럼 숫자 사이 점에서는 나누지 않는다.
 * 문장은 응답 그대로 두고 고치지 않는다(세 문장 이상이 와도 버리지 않고 설명에 둔다).
 */
export function splitConclusion(conclusion: string): { title: string; description?: string } {
  const text = conclusion.trim();
  const strongSpans = strongSpansOf(text);
  // 문장 끝 + 공백 + 다음 글자. 강조(**…**) 안의 문장 끝은 건너뛴다(ROC-219: 제목·설명에 짝 없는 별표가 갈라지지 않게).
  for (const match of text.matchAll(/[.!?]\s+(?=\S)/g)) {
    const end = match.index + 1;
    if (end < 2) continue;
    const title = text.slice(0, end);
    // 제목은 한 줄 안에서만 만든다.
    if (title.includes('\n')) break;
    if (strongSpans.some(([start, stop]) => match.index >= start && match.index < stop)) continue;
    return { title, description: text.slice(end).trim() };
  }
  return { title: text };
}

/** 원문에서 강조(**…**, 별표 포함) 구간의 [시작, 끝) 목록. 강조 파서(parseEmphasis)와 같은 규칙을 쓴다. */
function strongSpansOf(text: string): [number, number][] {
  const spans: [number, number][] = [];
  let offset = 0;
  for (const segment of parseEmphasis(text)) {
    const length = segment.strong ? segment.text.length + 4 : segment.text.length;
    if (segment.strong) spans.push([offset, offset + length]);
    offset += length;
  }
  return spans;
}

/** 고객군 이름(Figma 표기): "20대·여" → "20대 여성", "20대" → "20대 전체", "여" → "여성 전체" */
export function segmentLabel(group: string): string {
  const [age, gender] = group.split('·');
  if (gender) return `${age} ${GENDER_LABEL[gender as Gender] ?? gender}`;
  const genderLabel = GENDER_LABEL[group as Gender];
  return `${genderLabel ?? group} 전체`;
}

/** 응답 group으로 고객군을 찾는다(연령대×성별 → 연령대 → 성별) */
function findSegment(metrics: ProductMetrics, group: string): SegmentMetric | undefined {
  const { ageGroupGender, ageGroup, gender } = metrics.segments;
  return [...ageGroupGender, ...ageGroup, ...gender].find((item) => item.group === group);
}

export interface InsightStat {
  key: string;
  label: string;
  value: string;
  description: string;
}

/** 응답 고객군에서 찾았고 전환율이 있는 고객군. 못 찾거나 전환율이 없으면 undefined */
function ratedSegment(
  metrics: ProductMetrics,
  group: string,
): (SegmentMetric & { rate: Ratio }) | undefined {
  const item = findSegment(metrics, group);
  return item && item.rate !== null ? { ...item, rate: item.rate } : undefined;
}

/**
 * 대표 핵심 타깃(ROC-244). 서버가 정한 1위인 keyTargetGap.first를 쓰고, 후보가 1개라 keyTargetGap이 없으면 keyTargetGroups의 첫 고객군이다.
 * 서버는 화면에 보이는 전환율(소수 셋째 자리)로 순위를 매기므로 화면이 전환율을 다시 비교해 고르지 않는다.
 * 그 고객군이 응답 고객군에 없거나 전환율이 없으면 다른 후보로 바꾸지 않고 없다고 본다.
 */
export function representativeKeyTarget(
  metrics: ProductMetrics,
): (SegmentMetric & { rate: Ratio }) | undefined {
  const { keyTargetGap, keyTargetGroups } = metrics.proposed ?? {};
  const group = keyTargetGap?.first ?? keyTargetGroups?.[0];
  return group === undefined ? undefined : ratedSegment(metrics, group);
}

/**
 * 한 줄 결론 옆 핵심 수치(Figma Insight/Hero Stat 507:141). 값이 없는 수치는 뺀다.
 * 핵심 타깃은 서버가 정한 대표 고객군이다(representativeKeyTarget).
 */
export function heroStats(metrics: ProductMetrics): InsightStat[] {
  const stats: InsightStat[] = [];
  const { core, conversionRate, proposed = {} } = metrics;
  if (conversionRate !== null) {
    stats.push({
      key: 'conversion',
      label: '가상 구매 전환율',
      value: formatRate(conversionRate),
      description: `조회자 ${formatCount(core.uniqueViewers)} 중 ${formatCount(core.uniqueBuyers)}`,
    });
  }
  const baseline = proposed.categoryBaseline;
  if (baseline?.ratio != null && baseline.conversionRate !== null) {
    stats.push({
      key: 'category',
      label: `기존 ${baseline.categoryName} 대비`,
      value: formatRatioTimes(baseline.ratio),
      description: `기존 평균 ${formatRate(baseline.conversionRate)}`,
    });
  }
  const target = representativeKeyTarget(metrics);
  if (target) {
    stats.push({
      key: 'target',
      label: segmentLabel(target.group),
      value: formatRate(target.rate),
      description: `조회자 ${formatCount(target.uniqueViewers)}`,
    });
  }
  return stats;
}

export interface RateBar {
  key: string;
  label: string;
  rate: Ratio;
}

/**
 * 1. 가상 구매 전환율 비교 막대(Figma 508:4665): 이 상품 · 다른 테스트 상품 평균 · 기존 카테고리 평균.
 * 다른 테스트 상품 평균은 이 비교에서만 보인다(ROC-214·217). 비교할 평균이 하나도 없으면 그리지 않는다.
 */
export function compareBars(metrics: ProductMetrics): RateBar[] {
  const baseline = metrics.proposed?.categoryBaseline;
  if (metrics.conversionRate === null || !baseline) return [];
  const bars: RateBar[] = [{ key: 'product', label: '이 상품', rate: metrics.conversionRate }];
  const testRate = baseline.testProducts?.conversionRate;
  if (testRate != null) {
    bars.push({ key: 'testProducts', label: '다른 테스트 상품 평균', rate: testRate });
  }
  if (baseline.conversionRate !== null) {
    bars.push({
      key: 'baseline',
      label: `기존 ${baseline.categoryName} 평균`,
      rate: baseline.conversionRate,
    });
  }
  return bars.length > 1 ? bars : [];
}

/** 고객군별 막대에 보이는 최대 개수(Figma 508:4696) */
const MAX_TARGET_BARS = 4;

/**
 * 2. 고객군별 가상 구매 전환율 막대(Figma 508:4694). 핵심 타깃 고객군과 전체, 최대 4개.
 * 핵심 타깃 고객군은 서버 keyTargetGroups 순서(전환율 높은 순) 그대로 두고 다시 정렬하지 않는다(ROC-244).
 * 전체는 전환율이 전체보다 낮은 첫 후보 앞에 끼운다. 값이 같으면 후보 뒤에 온다.
 * 다른 테스트 상품·기존 평균 막대는 두지 않는다(ROC-214). 핵심 타깃이 없으면 그리지 않는다.
 * 핵심 타깃 후보와 전체만 그린다. Figma의 비후보 막대(20대 남성)는 예시 값이라 그리지 않는다(2026-11-10 사용자 결정, ROC-244).
 */
export function targetBars(metrics: ProductMetrics): RateBar[] {
  const { conversionRate } = metrics;
  const targets = (metrics.proposed?.keyTargetGroups ?? []).flatMap((group): RateBar[] => {
    const item = ratedSegment(metrics, group);
    return item ? [{ key: item.group, label: segmentLabel(item.group), rate: item.rate }] : [];
  });
  if (targets.length === 0 || conversionRate === null) return [];
  const overall: RateBar = { key: 'overall', label: '전체', rate: conversionRate };
  const overallIndex = targets.findIndex((bar) => bar.rate < conversionRate);
  const bars =
    overallIndex === -1
      ? [...targets, overall]
      : [...targets.slice(0, overallIndex), overall, ...targets.slice(overallIndex)];
  return bars.slice(0, MAX_TARGET_BARS);
}

/** 막대 끝 기본값 60%(Figma "막대 끝 = 60%") */
const RATE_BAR_MIN_MAX = 0.6;
const RATE_BAR_STEP = 0.2;

/** 막대 끝. 기본 60%, 넘는 값이 있으면 20%p 단위로 올린다(막대가 트랙을 넘지 않게). */
export function rateBarMax(rates: readonly Ratio[]): number {
  const max = Math.max(0, ...rates);
  if (max <= RATE_BAR_MIN_MAX) return RATE_BAR_MIN_MAX;
  return Math.round(Math.ceil(max / RATE_BAR_STEP - 1e-9) * RATE_BAR_STEP * 100) / 100;
}

/**
 * 3. 가격 카드(Figma 508:4729). 가격은 모두 100g(ml)당 원이다(공통 ADR-041 제안).
 * 카테고리 절반가량 범위는 기존 pricePosition.p25Price·p75Price(같은 단위)다.
 * 테스트 상품의 용량(Figma "4,900원 · 520g")은 응답에 없어 테스트 가격만 보인다.
 */
export function priceCards(
  price: ProposedDashboardMetrics['pricePosition'],
  testPrice: number,
): InsightStat[] {
  if (!price) return [];
  const per = price.amountUnit ? `100${price.amountUnit}당` : undefined;
  const cards: InsightStat[] = [];
  cards.push(
    {
      key: 'unit',
      label: per ? `테스트 상품 ${per}` : '테스트 상품 단위 가격',
      value: formatPrice(price.unitPrice),
      description: formatPrice(testPrice),
    },
    {
      key: 'median',
      label: per ? `카테고리 ${per} 중앙값` : '카테고리 중앙값',
      value: formatPrice(price.medianPrice),
      description: medianDiffText(price.diffRate),
    },
    {
      key: 'range',
      label: '카테고리 절반가량',
      value: `${NUMBER.format(price.p25Price)}~${formatPrice(price.p75Price)}`,
      description: per ? `${per} 가격 범위` : '가격 범위',
    },
  );
  return cards;
}

function medianDiffText(diffRate: number): string {
  if (diffRate === 0) return '중앙값과 같음';
  return `중앙값보다 ${formatRate(Math.abs(diffRate))} ${diffRate > 0 ? '높음' : '낮음'}`;
}

/**
 * 5. 표본 미터(Figma 509:4743): 연령대×성별 칸 중 고유 조회자 30명 이상 칸 수. 칸이 없으면 그리지 않는다.
 * 전체 칸 수는 받은 칸 수다. 서버가 조회자 0명 칸까지 연령대×성별 모든 칸(10칸)을 보낸다는 가정이다(지표 정의 4절, 연동 때 확인).
 */
export function sampleMeter(
  metrics: ProductMetrics,
): { passed: number; total: number } | undefined {
  const cells = metrics.segments.ageGroupGender;
  if (cells.length === 0) return undefined;
  const passed = cells.filter((cell) => cell.uniqueViewers >= SMALL_SAMPLE_MIN_VIEWERS).length;
  return { passed, total: cells.length };
}

export interface WeeklyTrendPoint {
  period: string;
  /** "1주차" */
  label: string;
  /** "10/05~11" */
  range: string;
  rate: Ratio;
  /** 첫 주·마지막 주만 95% 구간을 둔다(Figma 509:4715) */
  interval?: { lower: Ratio; upper: Ratio };
}

/** "10/05~10/11" → "10/05~11"(같은 달이면 끝 날짜의 달을 뺀다, Figma 509:4732) */
function shortWeekRange(weekStart: string): string {
  const [from, to] = formatWeekRange(weekStart).split('~');
  return from.slice(0, 2) === to.slice(0, 2) ? `${from}~${to.slice(3)}` : `${from}~${to}`;
}

/**
 * 4. 주별 가상 구매 전환율 선 차트(Figma 509:4706). 전환율이 있는 주만 점으로 잇고,
 * 첫 주·마지막 주의 95% 구간(trendIntervals)과 기존 카테고리 평균 점선을 둔다.
 */
export function weeklyTrend(
  metrics: ProductMetrics,
): { points: WeeklyTrendPoint[]; baseline?: Ratio } | undefined {
  const intervals = metrics.proposed?.trendIntervals ?? [];
  // 전환율이 없는 주(조회자 0명)는 점을 찍지 않고 건너뛴다. 95% 구간은 전환율이 있는 주 중 첫 주·마지막 주에 붙인다.
  const rated = metrics.trend.filter((point) => point.conversionRate !== null);
  if (rated.length === 0) return undefined;
  const points = rated.map((point, index): WeeklyTrendPoint => {
    const isEdge = index === 0 || index === rated.length - 1;
    const interval = isEdge ? intervals.find((item) => item.period === point.period) : undefined;
    return {
      period: point.period,
      label: `${weekNumber(point.period, metrics.collection.listedAt)}주차`,
      range: shortWeekRange(point.period),
      rate: point.conversionRate as Ratio,
      ...(interval && { interval: { lower: interval.lower, upper: interval.upper } }),
    };
  });
  const baseline = metrics.proposed?.categoryBaseline?.conversionRate ?? undefined;
  return baseline === undefined ? { points } : { points, baseline };
}
