import type {
  Judgement,
  JudgementTone,
  KeyTargetGap,
  KeyTargetGapCode,
  ProposedDashboardMetrics,
  ServerJudgement,
  TestProductsBaseline,
} from '../pages/dashboard/dashboardTypes';
import {
  isCount,
  isDate,
  isNonEmptyString,
  isNullableRate,
  isRecord,
  isUnitRatio,
  readList,
} from './metricsGuards';

/*
 * 지표 응답의 서버 판정 묶음 proposed 읽기(ROC-54, backend ROC-138 ProductMetricsResponse.Proposed·ProposedMetricsBuilder,
 * backend ADR 2026-11-03-dashboard-judgements). 서버는 proposed를 늘 객체로 보내고, 계산할 수 없는 값은 null, 배열은 빈 배열이다.
 *
 * 블록마다 따로 읽는다. 블록이 null이거나 모양이 약속과 다르면 그 블록만 비우고 응답 전체는 거절하지 않는다:
 * 판정 값은 보조 정보라 한 블록의 형식 오류 때문에 핵심 지표(core·trend·segments)까지 못 보게 하지 않는다.
 * 비운 블록은 화면이 그리지 않는다(값이 없으면 해당 카드·줄을 그리지 않는 기존 동작).
 * 배열 블록은 일부 칸만 버리면 칸의 짝(period·group)이 어긋나므로 한 칸이라도 틀리면 그 배열 전체를 비운다.
 */

const JUDGEMENT_TONES: ReadonlySet<string> = new Set<JudgementTone>([
  'positive',
  'neutral',
  'caution',
  'negative',
]);

function isJudgementTone(value: unknown): value is JudgementTone {
  return typeof value === 'string' && JUDGEMENT_TONES.has(value);
}

function readJudgement(value: unknown): Judgement | null {
  if (
    !isRecord(value) ||
    !isJudgementTone(value.tone) ||
    typeof value.label !== 'string' ||
    !(value.code === undefined || typeof value.code === 'string')
  ) {
    return null;
  }
  return {
    tone: value.tone,
    label: value.label,
    ...(value.code !== undefined && { code: value.code }),
  };
}

/** 윌슨 95% 구간 {lower, upper}(0~1, 하한 ≤ 상한). */
function readInterval(value: unknown): { lower: number; upper: number } | null {
  if (
    !isRecord(value) ||
    !isUnitRatio(value.lower) ||
    !isUnitRatio(value.upper) ||
    value.lower > value.upper
  ) {
    return null;
  }
  return { lower: value.lower, upper: value.upper };
}

function readPrevious(value: unknown): ProposedDashboardMetrics['previous'] {
  if (
    !isRecord(value) ||
    !isNullableRate(value.conversionRate) ||
    !isCount(value.uniqueBuyers) ||
    !isCount(value.uniqueViewers) ||
    // 칸별 노출 집계가 없어 서버가 늘 null이다. 키가 빠져도 같은 뜻으로 본다.
    !(value.viewRate === undefined || isNullableRate(value.viewRate))
  ) {
    return undefined;
  }
  return {
    conversionRate: value.conversionRate,
    uniqueBuyers: value.uniqueBuyers,
    uniqueViewers: value.uniqueViewers,
    viewRate: value.viewRate ?? null,
  };
}

function readImpression(value: unknown): ProposedDashboardMetrics['impression'] {
  if (!isRecord(value) || !isCount(value.uniqueImpressed) || !isNullableRate(value.viewRate)) {
    return undefined;
  }
  return { uniqueImpressed: value.uniqueImpressed, viewRate: value.viewRate };
}

function readPricePosition(value: unknown): ProposedDashboardMetrics['pricePosition'] {
  if (
    !isRecord(value) ||
    // 중앙값보다 싸면 음수, 3배면 2라 0~1이 아니다.
    typeof value.diffRate !== 'number' ||
    !Number.isFinite(value.diffRate) ||
    !isCount(value.medianPrice) ||
    !isCount(value.p25Price) ||
    !isCount(value.p75Price) ||
    // 테스트 가격(100g당 원)은 서버가 늘 준다. 없으면 점을 놓을 수 없어 이 블록을 비운다(화면은 "가격 위치를 계산하지 못했어요" 안내).
    !isCount(value.unitPrice) ||
    !(value.amountUnit === undefined || value.amountUnit === 'g' || value.amountUnit === 'ml')
  ) {
    return undefined;
  }
  return {
    diffRate: value.diffRate,
    medianPrice: value.medianPrice,
    p25Price: value.p25Price,
    p75Price: value.p75Price,
    unitPrice: value.unitPrice,
    ...(value.amountUnit !== undefined && { amountUnit: value.amountUnit }),
  };
}

/**
 * 가격 평가 분포(ROC-201, backend ROC-317·ADR 2026-11-12-price-survey). 서버는 늘 객체로 보내고 응답이 없으면 수 0·비율 null·smallSample true다.
 * 건수는 정수, 비율은 0~1(서버가 소수 셋째 자리로 한 번 반올림, 응답이 0건이면 null)이라 화면에서 다시 계산하지 않는다.
 * 서버 약속과 어긋나면(건수 합 ≠ responses, 응답이 있는데 비율 null, 응답이 없는데 비율이 있음) 읽은 값끼리 모순이라 이 블록만 비운다.
 */
function readPriceSurvey(value: unknown): ProposedDashboardMetrics['priceSurvey'] {
  if (
    !isRecord(value) ||
    !isCount(value.responses) ||
    !isCount(value.expensiveCount) ||
    !isCount(value.fairCount) ||
    !isCount(value.cheapCount) ||
    value.expensiveCount + value.fairCount + value.cheapCount !== value.responses ||
    !isNullableUnitRatio(value.expensiveRate) ||
    !isNullableUnitRatio(value.fairRate) ||
    !isNullableUnitRatio(value.cheapRate) ||
    typeof value.smallSample !== 'boolean'
  ) {
    return undefined;
  }
  const { responses } = value;
  const rates = [value.expensiveRate, value.fairRate, value.cheapRate];
  // 비율은 세 개가 모두 있거나(응답 있음) 모두 null이다(응답 0건).
  if (rates.some((rate) => (rate !== null) !== responses > 0)) return undefined;
  return {
    responses: value.responses,
    expensiveCount: value.expensiveCount,
    fairCount: value.fairCount,
    cheapCount: value.cheapCount,
    expensiveRate: value.expensiveRate,
    fairRate: value.fairRate,
    cheapRate: value.cheapRate,
    smallSample: value.smallSample,
  };
}

function isNullableUnitRatio(value: unknown): value is number | null {
  return value === null || isUnitRatio(value);
}

function readSample(value: unknown): ProposedDashboardMetrics['sample'] {
  if (!isRecord(value)) return undefined;
  const judgement = readJudgement(value.judgement);
  if (
    !judgement ||
    typeof value.label !== 'string' ||
    !(value.shortLabel === undefined || typeof value.shortLabel === 'string')
  ) {
    return undefined;
  }
  return {
    judgement,
    label: value.label,
    ...(value.shortLabel !== undefined && { shortLabel: value.shortLabel }),
  };
}

/**
 * 칸 하나의 구간 읽기. 모양이 맞으면 {구간}, 조회자 0명이라 lower·upper가 둘 다 null이면 {구간 없음}, 그 밖에는 null(형식 오류).
 * 구간이 없는 칸은 목록에서 빼도 화면이 period·group으로 짝짓기 때문에 어긋나지 않는다.
 */
function readCellInterval(
  value: Record<string, unknown>,
): { interval: { lower: number; upper: number } } | { interval: null } | null {
  if (value.lower === null && value.upper === null) return { interval: null };
  const interval = readInterval(value);
  return interval && { interval };
}

function readTrendIntervals(value: unknown): ProposedDashboardMetrics['trendIntervals'] {
  const cells = readList(value, (item) => {
    if (!isRecord(item) || !isDate(item.period)) return null;
    const cell = readCellInterval(item);
    return cell && { period: item.period, interval: cell.interval };
  });
  if (!cells) return undefined;
  return cells.flatMap(({ period, interval }) => (interval ? [{ period, ...interval }] : []));
}

function readSegmentIntervals(value: unknown): ProposedDashboardMetrics['segmentIntervals'] {
  const cells = readList(value, (item) => {
    if (!isRecord(item) || !isNonEmptyString(item.group)) return null;
    const cell = readCellInterval(item);
    return cell && { group: item.group, interval: cell.interval };
  });
  if (!cells) return undefined;
  return cells.flatMap(({ group, interval }) => (interval ? [{ group, ...interval }] : []));
}

function readKeyTargetGroups(value: unknown): string[] | undefined {
  return readList(value, (item) => (isNonEmptyString(item) ? item : null)) ?? undefined;
}

/*
 * 고객군 비교값(ROC-244, backend ROC-212, backend ADR 2026-11-09-key-target-comparison).
 * segmentRatios는 칸마다 {group, ratio}이고 값이 없는 칸은 칸을 남기고 ratio가 null이다(조회자 0명·전체 전환율 없음). 한 칸이라도 틀리면 배열 전체를 비운다.
 * keyTargetGap은 후보가 2개 미만이면 null이다. 객체가 모양이 다르거나 code가 모르는 값이면 그 블록만 비운다
 * (판정 코드를 추측해 close·distinct로 바꾸지 않는다). 화면은 keyTargetGap이 없으면 keyTargetGroups의 첫 후보를 쓴다.
 */

const KEY_TARGET_GAP_CODES: ReadonlySet<string> = new Set<KeyTargetGapCode>(['close', 'distinct']);

function isKeyTargetGapCode(value: unknown): value is KeyTargetGapCode {
  return typeof value === 'string' && KEY_TARGET_GAP_CODES.has(value);
}

function readSegmentRatios(value: unknown): ProposedDashboardMetrics['segmentRatios'] {
  return (
    readList(value, (item) => {
      // 배수는 1을 넘을 수 있어 0~1로 제한하지 않는다(전환율과 같은 규칙). 서버가 이미 반올림한 값이라 다시 반올림하지 않는다.
      if (!isRecord(item) || !isNonEmptyString(item.group) || !isNullableRate(item.ratio)) {
        return null;
      }
      return { group: item.group, ratio: item.ratio };
    }) ?? undefined
  );
}

function readKeyTargetGap(value: unknown): KeyTargetGap | undefined {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value.first) ||
    !isNonEmptyString(value.second) ||
    !isUnitRatio(value.diff) ||
    !isKeyTargetGapCode(value.code)
  ) {
    return undefined;
  }
  return { first: value.first, second: value.second, diff: value.diff, code: value.code };
}

function readServerJudgement(value: unknown): ServerJudgement | null {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value.key) ||
    typeof value.label !== 'string' ||
    typeof value.basis !== 'string'
  ) {
    return null;
  }
  const judgement = readJudgement(value.judgement);
  return judgement && { key: value.key, label: value.label, judgement, basis: value.basis };
}

function readJudgements(value: unknown): ServerJudgement[] | undefined {
  return readList(value, readServerJudgement) ?? undefined;
}

/*
 * categoryBaseline(backend ADR 2026-11-04-dashboard-category-baseline, ROC-199).
 * 비교할 기존 상품이 없으면 객체는 오고 conversionRate·ratio가 null이다. 그 상태("비교 대상 없음")를 그리려면 null을 받아야 한다.
 * 전환율·ratio는 1을 넘을 수 있어 0~1로 제한하지 않는다. 비율은 서버가 반올림한 값이라 다시 반올림하지 않는다(ADR-040).
 * 두 평균의 conversionInterval(ROC-205, backend ADR 2026-11-05-category-baseline-interval)은 조회자 합이 0이면 null이다.
 * null·키 없음·모양 오류는 구간 키만 비운다(평균 값과 나머지 줄은 살린다). 구간은 표시용이라 판정에 쓰지 않는다.
 */

function isNonNegativeNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function readTestProducts(value: unknown): TestProductsBaseline | null {
  // 다른 기업이 2곳 미만이면 서버가 null을 준다. 모양이 틀려도 이 평균만 비우고 기존 평균 비교는 살린다.
  if (
    !isRecord(value) ||
    !isNullableRate(value.conversionRate) ||
    !isCount(value.uniqueViewers) ||
    typeof value.smallSample !== 'boolean'
  ) {
    return null;
  }
  const interval = readInterval(value.conversionInterval);
  return {
    conversionRate: value.conversionRate,
    ...(interval && { conversionInterval: interval }),
    uniqueViewers: value.uniqueViewers,
    smallSample: value.smallSample,
  };
}

function readCategoryBaseline(value: unknown): ProposedDashboardMetrics['categoryBaseline'] {
  if (!isRecord(value)) return undefined;
  const judgement = readJudgement(value.judgement);
  if (
    !judgement ||
    typeof value.categoryName !== 'string' ||
    !isNullableRate(value.conversionRate) ||
    !isCount(value.uniqueViewers) ||
    typeof value.smallSample !== 'boolean' ||
    !(value.ratio === null || isNonNegativeNumber(value.ratio))
  ) {
    return undefined;
  }
  const interval = readInterval(value.conversionInterval);
  return {
    categoryName: value.categoryName,
    conversionRate: value.conversionRate,
    ...(interval && { conversionInterval: interval }),
    uniqueViewers: value.uniqueViewers,
    smallSample: value.smallSample,
    ratio: value.ratio,
    judgement,
    testProducts: readTestProducts(value.testProducts),
  };
}

/**
 * proposed 묶음을 화면 타입으로 옮긴다. 묶음이 없거나 객체가 아니면 undefined이고, 블록마다 읽히는 것만 담는다.
 * null·모양이 다른 블록은 키 자체를 두지 않는다(화면은 값이 없는 블록을 그리지 않는다).
 */
export function readProposed(value: unknown): ProposedDashboardMetrics | undefined {
  if (!isRecord(value)) return undefined;
  const blocks: ProposedDashboardMetrics = {
    conversionInterval: readInterval(value.conversionInterval) ?? undefined,
    previous: readPrevious(value.previous),
    impression: readImpression(value.impression),
    categoryBaseline: readCategoryBaseline(value.categoryBaseline),
    pricePosition: readPricePosition(value.pricePosition),
    sample: readSample(value.sample),
    trendIntervals: readTrendIntervals(value.trendIntervals),
    segmentIntervals: readSegmentIntervals(value.segmentIntervals),
    segmentRatios: readSegmentRatios(value.segmentRatios),
    keyTargetGroups: readKeyTargetGroups(value.keyTargetGroups),
    keyTargetGap: readKeyTargetGap(value.keyTargetGap),
    judgements: readJudgements(value.judgements),
    priceSurvey: readPriceSurvey(value.priceSurvey),
  };
  // 값이 없는 블록은 undefined 키가 아니라 아예 없는 키로 둔다(비교·직렬화가 키 유무를 구분한다).
  return Object.fromEntries(
    Object.entries(blocks).filter(([, block]) => block !== undefined),
  ) as ProposedDashboardMetrics;
}
