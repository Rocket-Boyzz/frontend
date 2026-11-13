import { formatRate } from './dashboardFormat';
import { collectionDays, periodOptions, toSeoulDate } from './dashboardPeriods';
import {
  AGE_GROUPS,
  crossGroup,
  GENDERS,
  SAMPLE_DECISION_MIN_VIEWERS,
  SMALL_SAMPLE_MIN_VIEWERS,
} from './dashboardGroups';
import type {
  CompanyProduct,
  DashboardPeriod,
  Judgement,
  KeyTargetGap,
  ProductMetrics,
  ProposedDashboardMetrics,
  SegmentMetric,
  ServerJudgement,
  TrendPoint,
  TrendUnit,
} from './dashboardTypes';

/*
 * ROC-53 목데이터. 지표(§10)는 ROC-58, 상품 목록(BE-API §7)은 ROC-54로 실제 API를 부른다.
 * 이 값은 화면 상태 미리보기(pages/dev)·컴포넌트 테스트의 입력과 테스트 가짜 서버(src/test/dashboardMetricsApi.ts)의 본문 원본에만 쓴다.
 * 첫 상품의 전체 기간 값은 Figma SCR-023(116:1935 주별·124:2441 일별) 예시 숫자를 그대로 옮겼다.
 * 이미지 주소는 비워 썸네일 바탕만 보인다(Figma의 '마라' 글자는 예시 표기, Guide H).
 */

export const MOCK_COMPANY_PRODUCTS: readonly CompanyProduct[] = [
  {
    id: '2b6f0e10-0000-4000-8000-000000000001',
    name: '불향 마라 비빔면',
    price: 4900,
    status: 'listed',
    listedAt: '2026-10-04T15:00:00Z',
    productDraftId: '5c2b0a10-0000-4000-8000-000000000011',
    hiddenAt: null,
    mainImageUrl: null,
    categoryPath: '가공식품 > 라면/면류 > 비빔면',
  },
  {
    id: '2b6f0e10-0000-4000-8000-000000000002',
    name: '저당 초코 그래놀라바',
    price: 1800,
    status: 'listed',
    listedAt: '2026-10-11T15:00:00Z',
    productDraftId: '5c2b0a10-0000-4000-8000-000000000012',
    hiddenAt: null,
    mainImageUrl: null,
    categoryPath: '가공식품 > 과자/떡/베이커리 > 쿠키',
  },
  {
    id: '2b6f0e10-0000-4000-8000-000000000003',
    name: '흑임자 두유 라떼',
    price: 2500,
    status: 'hidden',
    listedAt: '2026-10-04T15:00:00Z',
    productDraftId: '5c2b0a10-0000-4000-8000-000000000013',
    // 내린 날(Asia/Seoul 10/20)까지가 운영 기간이다.
    hiddenAt: '2026-10-20T03:00:00Z',
    mainImageUrl: null,
    categoryPath: '가공식품 > 우유/두유/요거트 > 두유',
  },
  {
    // ROC-57 표본 부족(판정 보류, Figma 122:2433): 10/20 진열, 고유 조회자 23명
    id: '2b6f0e10-0000-4000-8000-000000000004',
    name: '들기름 메밀 막국수',
    price: 4900,
    status: 'listed',
    listedAt: '2026-10-19T15:00:00Z',
    productDraftId: '5c2b0a10-0000-4000-8000-000000000014',
    hiddenAt: null,
    mainImageUrl: null,
    categoryPath: '가공식품 > 라면/면류 > 막국수',
  },
  {
    // ROC-57 수집 데이터 없음(Figma 122:2114): 10/24 진열, 아직 조회 없음
    id: '2b6f0e10-0000-4000-8000-000000000005',
    name: '현미 누룽지 스낵',
    price: 2200,
    status: 'listed',
    listedAt: '2026-10-23T15:00:00Z',
    productDraftId: '5c2b0a10-0000-4000-8000-000000000015',
    hiddenAt: null,
    mainImageUrl: null,
    categoryPath: '가공식품 > 과자/떡/베이커리 > 스낵',
  },
];

function mockProductById(id: string): CompanyProduct {
  const product = MOCK_COMPANY_PRODUCTS.find((item) => item.id === id);
  if (!product) throw new Error(`목 상품이 없습니다: ${id}`);
  return product;
}

/** 판정 보류(Figma 122:2433) 목 상품. 배열 순서와 상관없이 id로 찾는다. */
export const MOCK_HELD_PRODUCT = mockProductById('2b6f0e10-0000-4000-8000-000000000004');
/** 수집 데이터 없음(Figma 122:2114) 목 상품 */
export const MOCK_NO_DATA_PRODUCT = mockProductById('2b6f0e10-0000-4000-8000-000000000005');

/** 수집 기준(BE-API §10 collection.basis 예시 문구) */
const MOCK_COLLECTION_BASIS = '로그인한 소비자의 상세 조회·가상 구매';

/**
 * 목 기준 '오늘'(Asia/Seoul). 진열 중 목 상품의 운영 기간 끝이다. 내린 목 상품은 hiddenAt까지다.
 * 실제 화면은 시스템 날짜를 쓰므로(useProductMetrics), 테스트는 vi.setSystemTime으로 이 날짜에 맞춘다(test/dashboardMetricsApi.ts).
 */
export const MOCK_TODAY = '2026-10-25';

/** 첫 상품(10/05 진열)의 기간 선택지: 전체·최근 2주·최근 1주 */
export const MOCK_DASHBOARD_PERIODS: readonly DashboardPeriod[] = periodOptions(
  MOCK_COMPANY_PRODUCTS[0].listedAt,
  MOCK_TODAY,
);

interface MockBase {
  uniqueViewers: number;
  uniqueBuyers: number;
  purchases: number;
  views: number;
  impressionViewers: number;
  /**
   * 같은 세부 카테고리 비교 값(backend categoryBaseline). 없으면 응답의 categoryBaseline이 null인 상품(카테고리 없음 등)이다.
   * conversionRate가 null이면 비교할 기존 상품이 없는 상태다. 소표본 여부·ratio·판정은 값에서 계산한다.
   */
  baseline?: {
    categoryName: string;
    conversionRate: number | null;
    uniqueViewers: number;
    /** 다른 기업 테스트 상품 평균. null이면 다른 기업이 2곳 미만이다. */
    testProducts: { conversionRate: number | null; uniqueViewers: number } | null;
  };
  pricePosition?: ProposedDashboardMetrics['pricePosition'];
  /**
   * 가격 평가 건수 [비싸다, 적절하다, 싸다](고른 기간이 전체일 때). 없으면 응답 0건이다(서버는 priceSurvey를 늘 객체로 준다, backend ROC-317).
   * 기간을 줄이면 PERIOD_SCALE로 줄인다.
   */
  priceSurvey?: readonly [number, number, number];
  /**
   * 추이 칸 [고유 조회자, 고유 구매자]를 직접 정할 때. 주별은 진열한 주(월요일)부터, 일별은 진열한 날부터 차례로 둔다.
   * 없으면 첫 상품(Figma 예시) 추이를 조회자·구매자 비율로 줄여 쓴다.
   */
  trend?: Record<TrendUnit, readonly (readonly [number, number])[]>;
  /**
   * 연령대×성별 칸 [고유 조회자, 고유 구매자]를 직접 정할 때(행 AGE_GROUPS, 열 GENDERS). 칸 합이 core와 같아야 한다.
   * 없으면 첫 상품(Figma 예시) 칸을 조회자·구매자 비율로 줄여 쓴다.
   */
  cross?: readonly (readonly (readonly [number, number])[])[];
}

/**
 * 가격은 100g당 원이다(공통 ADR-041 제안, backend ADR dashboard-judgements). 서버는 테스트 상품의 100g당 가격 unitPrice와 단위 amountUnit도 준다.
 * 예시는 Figma 대시보드·인사이트 공통 값이다: 테스트 상품 4,900원 · 520g → 100g당 942원이 카테고리 100g당 중앙값 870원보다 8.3% 높다
 * (942 ÷ 870 − 1 = 0.083). 25%·75% 값은 760원·1,010원이라 구간 안이다.
 */
const MOCK_PRICE_POSITION = {
  diffRate: 0.083,
  medianPrice: 870,
  p25Price: 760,
  p75Price: 1010,
  unitPrice: 942,
  amountUnit: 'g',
} as const;

const BASES: Record<string, MockBase> = {
  [MOCK_COMPANY_PRODUCTS[0].id]: {
    uniqueViewers: 214,
    uniqueBuyers: 71,
    purchases: 81,
    views: 268,
    impressionViewers: 780,
    baseline: {
      categoryName: '비빔면',
      conversionRate: 0.22,
      uniqueViewers: 640,
      testProducts: { conversionRate: 0.239, uniqueViewers: 402 },
    },
    pricePosition: { ...MOCK_PRICE_POSITION },
    // Figma 125:2478 예시: 52건(비싸다 15 · 적절하다 30 · 싸다 7 → 28.8% · 57.7% · 13.5%)
    priceSurvey: [15, 30, 7],
  },
  [MOCK_COMPANY_PRODUCTS[1].id]: {
    uniqueViewers: 96,
    uniqueBuyers: 18,
    purchases: 19,
    views: 120,
    impressionViewers: 410,
    // 다른 기업 테스트 상품이 2곳 미만이라 testProducts가 null이다.
    baseline: {
      categoryName: '쿠키',
      conversionRate: 0.21,
      uniqueViewers: 860,
      testProducts: null,
    },
    // 가격 위치는 비워 "카드 일부 없음" 모양을 보인다(해당 카드를 그리지 않음).
    // 12건이라 가격 평가 분포가 소표본(30건 미만)이다.
    priceSurvey: [6, 5, 1],
  },
  [MOCK_COMPANY_PRODUCTS[2].id]: {
    uniqueViewers: 58,
    uniqueBuyers: 9,
    purchases: 9,
    views: 70,
    impressionViewers: 300,
  },
  // Figma 122:2433 숫자(21.7%·5명·가상 구매 6건·23명·노출 125명·0.99배·+8.3%)
  [MOCK_HELD_PRODUCT.id]: {
    uniqueViewers: 23,
    uniqueBuyers: 5,
    purchases: 6,
    views: 29,
    impressionViewers: 125,
    // 기존 상품 조회자가 30명 미만(소표본)이라 값은 오고 판정만 보류한다.
    baseline: {
      categoryName: '막국수',
      conversionRate: 0.22,
      uniqueViewers: 24,
      testProducts: { conversionRate: 0.2, uniqueViewers: 12 },
    },
    pricePosition: { ...MOCK_PRICE_POSITION },
    // 10/20(화) 진열이라 주별은 10/19 주 한 칸(6일)이 core와 같다. 일별은 하루 고유 조회자라 합이 core보다 클 수 있다.
    trend: {
      week: [[23, 5]],
      day: [
        [6, 1],
        [5, 1],
        [4, 1],
        [4, 0],
        [3, 1],
        [4, 1],
      ],
    },
    // 칸 합이 core(23명·5명)와 같다. 모든 칸이 30명 미만이라 소표본이다.
    cross: [
      [
        [1, 0],
        [1, 0],
      ],
      [
        [5, 2],
        [3, 1],
      ],
      [
        [3, 1],
        [3, 0],
      ],
      [
        [2, 1],
        [2, 0],
      ],
      [
        [2, 0],
        [1, 0],
      ],
    ],
  },
  [MOCK_NO_DATA_PRODUCT.id]: {
    uniqueViewers: 0,
    uniqueBuyers: 0,
    purchases: 0,
    views: 0,
    impressionViewers: 0,
  },
};

/** 기간 길이 비율(전체 3주 기준). 목에서 조건을 바꾸면 숫자가 바뀌게 하려는 것이다. */
const PERIOD_SCALE: Record<string, number> = { all: 1, 'last-2-weeks': 0.62, 'last-week': 0.33 };

/**
 * 카테고리 대비 서버 판정(backend CategoryBaselineRule). 기존 평균과만 비교한다.
 * 이 상품 윌슨 구간 하한이 평균보다 높으면 높음(positive), 상한이 낮으면 낮음(caution), 그 밖은 비슷(neutral).
 * 이 상품이 소표본이거나, 기존 평균이 소표본이거나, 기존 평균이 없으면 판정 보류(neutral).
 */
function categoryJudgement(values: {
  interval: { lower: number; upper: number } | undefined;
  baselineRate: number | null;
  isHeld: boolean;
  isBaselineSmall: boolean;
}): Judgement {
  const { interval, baselineRate, isHeld, isBaselineSmall } = values;
  if (isHeld || isBaselineSmall || baselineRate === null || interval === undefined) {
    return { code: 'insufficient', tone: 'neutral', label: '판정 보류' };
  }
  if (interval.lower > baselineRate) return { code: 'higher', tone: 'positive', label: '높음' };
  if (interval.upper < baselineRate) return { code: 'lower', tone: 'caution', label: '낮음' };
  return { code: 'similar', tone: 'neutral', label: '비슷' };
}

/** 서버처럼 ratio를 소수 둘째 자리로 반올림한다. 이 상품 조회자가 없거나 기존 평균이 없거나 0이면 null. */
function categoryRatio(conversionRate: number | null, baselineRate: number | null) {
  if (conversionRate === null || baselineRate === null || baselineRate === 0) return null;
  return Math.round((conversionRate / baselineRate) * 100) / 100;
}

/**
 * 평균의 95% 구간(서버 계산 자리, ROC-205). 서버는 합한 값(Σ구매자, Σ조회자)의 윌슨 구간을 주므로 평균 × 조회자로 구매자를 되살려 계산한다.
 * Figma 117:2049 예시(기존 22.0%·640명 → 19.0~25.4%, 다른 테스트 23.9%·402명 → 20.0~28.3%)와 같은 값이 나온다. 평균이 없으면(조회자 0) 구간도 없다.
 */
function baselineIntervalOf(average: { conversionRate: number | null; uniqueViewers: number }) {
  if (average.conversionRate === null) return undefined;
  const interval = wilsonInterval(
    Math.round(average.conversionRate * average.uniqueViewers),
    average.uniqueViewers,
  );
  return interval && { conversionInterval: interval };
}

function categoryBaselineFor(
  baseline: NonNullable<MockBase['baseline']>,
  values: {
    conversionRate: number | null;
    interval: { lower: number; upper: number } | undefined;
    isHeld: boolean;
  },
): NonNullable<ProposedDashboardMetrics['categoryBaseline']> {
  const isBaselineSmall = baseline.uniqueViewers < SMALL_SAMPLE_MIN_VIEWERS;
  return {
    categoryName: baseline.categoryName,
    conversionRate: baseline.conversionRate,
    ...baselineIntervalOf(baseline),
    uniqueViewers: baseline.uniqueViewers,
    smallSample: isBaselineSmall,
    ratio: categoryRatio(values.conversionRate, baseline.conversionRate),
    judgement: categoryJudgement({
      interval: values.interval,
      baselineRate: baseline.conversionRate,
      isHeld: values.isHeld,
      isBaselineSmall,
    }),
    testProducts: baseline.testProducts && {
      conversionRate: baseline.testProducts.conversionRate,
      ...baselineIntervalOf(baseline.testProducts),
      uniqueViewers: baseline.testProducts.uniqueViewers,
      smallSample: baseline.testProducts.uniqueViewers < SMALL_SAMPLE_MIN_VIEWERS,
    },
  };
}

/**
 * 표본 충분도 3단계(ADR-029 제안: 30명 미만 판정 보류, 30~99명 표본 적음, 100명 이상 판정 가능).
 * 문구는 Figma(116:2025·122:2433)와 ROC-53 표기("표본 적음 (100명 미만)")를 따른다(서버 문구 자리).
 */
function sampleFor(uniqueViewers: number): ProposedDashboardMetrics['sample'] {
  if (uniqueViewers >= SAMPLE_DECISION_MIN_VIEWERS) {
    return {
      judgement: { tone: 'positive', label: '판정 가능' },
      label: '표본 판정 가능 (100명 이상)',
      shortLabel: '판정 가능',
    };
  }
  if (uniqueViewers >= SMALL_SAMPLE_MIN_VIEWERS) {
    return {
      judgement: { tone: 'caution', label: '표본 적음' },
      label: '표본 적음 (100명 미만)',
      shortLabel: '표본 적음',
    };
  }
  return {
    judgement: { tone: 'negative', label: '판정 보류' },
    label: '표본 보류 (30명 미만)',
    shortLabel: '판정 보류',
  };
}

/** 서버처럼 비율을 소수 셋째 자리로 반올림한다(지표 정의 6절). */
function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function rateOf(buyers: number, viewers: number): number | null {
  return viewers > 0 ? round3(buyers / viewers) : null;
}

/** 가격 평가 소표본 기준 건수(backend rocket.dashboard.small-sample-price-ratings 기본값, 제안). 고유 조회자 기준(30명)과 따로다. */
const PRICE_SURVEY_SMALL_SAMPLE = 30;

/**
 * 서버처럼 건수·비율·소표본을 만든다(backend PriceSurveyRule). 비율은 건수 ÷ 응답 수를 셋째 자리로 한 번 반올림하고, 응답이 0건이면 null이다.
 * 건수가 없으면 응답 0건이다.
 */
function priceSurveyOf(
  counts: readonly [number, number, number] | undefined,
  scale: number,
): NonNullable<ProposedDashboardMetrics['priceSurvey']> {
  const [expensiveCount, fairCount, cheapCount] = (counts ?? [0, 0, 0]).map((count) =>
    Math.round(count * scale),
  );
  const responses = expensiveCount + fairCount + cheapCount;
  return {
    responses,
    expensiveCount,
    fairCount,
    cheapCount,
    expensiveRate: rateOf(expensiveCount, responses),
    fairRate: rateOf(fairCount, responses),
    cheapRate: rateOf(cheapCount, responses),
    smallSample: responses < PRICE_SURVEY_SMALL_SAMPLE,
  };
}

/** 윌슨 95% 구간(서버 계산 자리). Figma 예시 구간(71/214 → 27.2~39.7%, 31/96 → 23.8~42.2%)과 같은 값이 나온다. */
function wilsonInterval(buyers: number, viewers: number) {
  if (viewers === 0) return undefined;
  const z = 1.96;
  const p = buyers / viewers;
  const denominator = 1 + (z * z) / viewers;
  const center = (p + (z * z) / (2 * viewers)) / denominator;
  const half =
    (z * Math.sqrt((p * (1 - p)) / viewers + (z * z) / (4 * viewers * viewers))) / denominator;
  return { lower: round3(Math.max(0, center - half)), upper: round3(Math.min(1, center + half)) };
}

/*
 * 첫 상품 전체 기간의 추이·고객군 원본(Figma 116:2080·124:2492·117:2078·117:2126 숫자).
 * 다른 상품은 조회자·구매자 비율로 줄여 쓴다.
 */
const WEEK_STARTS = ['2026-10-05', '2026-10-12', '2026-10-19'];
const WEEKLY: readonly [number, number][] = [
  [96, 31],
  [86, 24],
  [70, 16],
];
const DAILY_VIEWERS = [
  17, 17, 18, 20, 20, 22, 12, 20, 16, 8, 12, 11, 19, 22, 12, 10, 12, 11, 9, 11, 23,
];
const DAILY_BUYERS = [3, 9, 4, 3, 3, 5, 4, 5, 5, 0, 5, 2, 5, 2, 2, 3, 4, 2, 1, 1, 3];
/** 연령대×성별 [조회자, 구매자]. 행은 AGE_GROUPS, 열은 GENDERS 순서 */
const CROSS: readonly (readonly (readonly [number, number])[])[] = [
  [
    [10, 3],
    [8, 2],
  ],
  [
    [48, 26],
    [34, 11],
  ],
  [
    [30, 10],
    [28, 7],
  ],
  [
    [18, 4],
    [16, 4],
  ],
  [
    [12, 1],
    [10, 3],
  ],
];
const SOURCE_VIEWERS = 214;
const SOURCE_BUYERS = 71;
/** 핵심 타깃 후보로 보는 기준: 상품 전체 전환율의 1.2배 이상(목 규칙, 서버 판정 자리) */
const KEY_TARGET_RATIO = 1.2;
/** 핵심 타깃 1·2위 전환율 차이가 이 값(1%p) 미만이면 근소(close)다(backend 설정 rocket.dashboard.key-target-close-gap) */
const KEY_TARGET_CLOSE_GAP = 0.01;
const DAY_MS = 24 * 60 * 60 * 1000;

function addDays(date: string, days: number): string {
  const time = Date.UTC(
    Number(date.slice(0, 4)),
    Number(date.slice(5, 7)) - 1,
    Number(date.slice(8, 10)),
  );
  return new Date(time + days * DAY_MS).toISOString().slice(0, 10);
}

/** 그 날이 속한 주의 월요일 */
function mondayOf(date: string): string {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return addDays(date, -((day + 6) % 7));
}

interface Scale {
  viewers: number;
  buyers: number;
}

function scaled([viewers, buyers]: readonly [number, number], scale: Scale): [number, number] {
  const v = Math.round(viewers * scale.viewers);
  return [v, Math.min(v, Math.round(buyers * scale.buyers))];
}

function trendPoint(period: string, [viewers, buyers]: [number, number]): TrendPoint {
  return {
    period,
    views: Math.round(viewers * 1.25),
    purchases: Math.round(buyers * 1.1),
    uniqueViewers: viewers,
    uniqueBuyers: buyers,
    conversionRate: rateOf(buyers, viewers),
  };
}

/** 기간 안이면서 진열한 주(일별은 진열한 날)부터의 칸 */
function mockTrend(unit: TrendUnit, period: DashboardPeriod, scale: Scale, listed: string) {
  const points =
    unit === 'week'
      ? WEEK_STARTS.map((start, index) => trendPoint(start, scaled(WEEKLY[index], scale)))
      : DAILY_VIEWERS.map((viewers, index) =>
          trendPoint(addDays(WEEK_STARTS[0], index), scaled([viewers, DAILY_BUYERS[index]], scale)),
        );
  const firstPeriod = unit === 'week' ? mondayOf(listed) : listed;
  const lastPeriod = unit === 'week' ? mondayOf(period.to) : period.to;
  const fromPeriod = unit === 'week' ? mondayOf(period.from) : period.from;
  return points.filter(
    (point) =>
      point.period >= fromPeriod && point.period <= lastPeriod && point.period >= firstPeriod,
  );
}

/** 직접 정한 추이 칸(MockBase.trend). 진열한 주·날부터 차례로 날짜를 붙이고 기간 안의 칸만 남긴다. */
function fixedTrend(
  unit: TrendUnit,
  period: DashboardPeriod,
  cells: readonly (readonly [number, number])[],
  listed: string,
) {
  const start = unit === 'week' ? mondayOf(listed) : listed;
  const step = unit === 'week' ? 7 : 1;
  const fromPeriod = unit === 'week' ? mondayOf(period.from) : period.from;
  const lastPeriod = unit === 'week' ? mondayOf(period.to) : period.to;
  return cells
    .map(([viewers, buyers], index) => trendPoint(addDays(start, index * step), [viewers, buyers]))
    .filter((point) => point.period >= fromPeriod && point.period <= lastPeriod);
}

function segment(group: string, [viewers, buyers]: [number, number]): SegmentMetric {
  return {
    group,
    uniqueViewers: viewers,
    uniqueBuyers: buyers,
    rate: rateOf(buyers, viewers),
    smallSample: viewers < SMALL_SAMPLE_MIN_VIEWERS,
  };
}

function sumPairs(pairs: [number, number][]): [number, number] {
  return pairs.reduce<[number, number]>((acc, [v, b]) => [acc[0] + v, acc[1] + b], [0, 0]);
}

/** 고객군은 순서·칸 수를 고정해 모두 채운다(조회자 0명 칸 포함, 지표 정의 4절). */
function mockSegments(scale: Scale, cross: MockBase['cross'] = CROSS) {
  const cells = cross.map((row) => row.map((cell) => scaled(cell, scale)));
  return {
    ageGroup: AGE_GROUPS.map((age, a) => segment(age, sumPairs(cells[a]))),
    gender: GENDERS.map((gender, g) => segment(gender, sumPairs(cells.map((row) => row[g])))),
    ageGroupGender: AGE_GROUPS.flatMap((age, a) =>
      GENDERS.map((gender, g) => segment(crossGroup(age, gender), cells[a][g])),
    ),
  };
}

/**
 * 소표본이 아닌 고객군 중 전환율이 가장 높고 전체의 1.2배 이상이면 핵심 타깃 후보.
 * 소표본 칸은 순위·강조에서 뺀다(지표 정의 5.2).
 */
function keyTarget(items: SegmentMetric[], overall: number | null): SegmentMetric[] {
  if (overall === null) return [];
  const best = items
    .filter((item) => !item.smallSample && item.rate !== null)
    .sort((a, b) => (b.rate ?? 0) - (a.rate ?? 0))[0];
  return best && (best.rate ?? 0) >= overall * KEY_TARGET_RATIO ? [best] : [];
}

/**
 * 서버(backend ROC-212)처럼 후보를 화면에 보이는 전환율 높은 순으로 놓는다. 같으면 들어온 순서(연령대 → 성별 → 교차)를 지킨다.
 * 정렬은 안정 정렬이라 같은 값은 순서가 바뀌지 않는다. keyTargetGroups와 1·2위(keyTargetGap)가 모두 이 순서를 쓴다.
 */
function rankKeyTargets(candidates: SegmentMetric[]): SegmentMetric[] {
  return [...candidates].sort((a, b) => (b.rate ?? 0) - (a.rate ?? 0));
}

/**
 * 1·2위 차이. 순서가 정해진 후보(rankKeyTargets)의 앞 두 개를 쓴다. 보이는 전환율끼리 뺀 값이고 다시 반올림하지 않는다
 * (소수 셋째 자리 값끼리 빼 부동소수 오차만 정리한다). 차이가 1%p 미만이면(동률 포함) close, 그 이상이면 distinct다.
 * 후보가 2개 미만이면 없다.
 */
function keyTargetGapOf(ranked: SegmentMetric[]): KeyTargetGap | undefined {
  const [first, second] = ranked;
  if (!first || !second) return undefined;
  const diff = round3((first.rate ?? 0) - (second.rate ?? 0));
  return {
    first: first.group,
    second: second.group,
    diff,
    code: diff < KEY_TARGET_CLOSE_GAP ? 'close' : 'distinct',
  };
}

/**
 * 고객군 한 칸의 전체 대비 배수. 서버처럼 정확한 분수 (구매자 × 전체 조회자) ÷ (조회자 × 전체 구매자)를
 * 소수 둘째 자리로 한 번만 HALF_UP 반올림한다. 부동소수 나눗셈(1.005 → 1.00)을 피하려고 정수끼리 계산한다.
 * 고객군 조회자가 0명이거나 전체 구매자가 0명이면 null이다.
 */
export function segmentRatioOf(
  item: Pick<SegmentMetric, 'uniqueViewers' | 'uniqueBuyers'>,
  overall: { viewers: number; buyers: number },
): number | null {
  if (item.uniqueViewers === 0 || overall.buyers === 0 || overall.viewers === 0) return null;
  const numerator = item.uniqueBuyers * overall.viewers;
  const denominator = item.uniqueViewers * overall.buyers;
  // 비율 × 100을 반올림한 정수 = floor((200 × 분자 + 분모) ÷ (2 × 분모))
  const scaled = 200 * numerator + denominator;
  const divisor = 2 * denominator;
  return (scaled - (scaled % divisor)) / divisor / 100;
}

/**
 * 고른 기간에 반응이 없는 목 지표. core가 모두 0이고 추이는 빈 배열이다(지표 정의 4절).
 * 수집 데이터 없음 상품(ROC-57)과, 앞선 기간에 반응이 있던 상품의 운영 기간 일부만 고른 경우(ROC-181 화면 상태 미리보기)에 쓴다.
 * 없는 상품이면 undefined.
 */
export function mockEmptyPeriodMetrics(
  productId: string,
  period: DashboardPeriod,
  unit: TrendUnit,
): ProductMetrics | undefined {
  const product = MOCK_COMPANY_PRODUCTS.find((item) => item.id === productId);
  if (!product) return undefined;
  return {
    productId,
    range: { from: period.from, to: period.to, unit, timezone: 'Asia/Seoul' },
    collection: { listedAt: product.listedAt, basis: MOCK_COLLECTION_BASIS },
    core: { views: 0, purchases: 0, uniqueViewers: 0, uniqueBuyers: 0, smallSample: true },
    conversionRate: null,
    trend: [],
    // 고객군은 칸 수를 고정해 0명 칸으로 채운다(지표 정의 4절, 아래 mockSegments와 같은 규칙)
    segments: mockSegments({ viewers: 0, buyers: 0 }),
  };
}

/** 목 지표 조회. 없는 상품이면 undefined. */
export function mockProductMetrics(
  productId: string,
  period: DashboardPeriod,
  unit: TrendUnit,
): ProductMetrics | undefined {
  const base = BASES[productId];
  if (!base) return undefined;
  // 수집 데이터 없음(ROC-57)
  if (base.uniqueViewers === 0) return mockEmptyPeriodMetrics(productId, period, unit);
  const product = MOCK_COMPANY_PRODUCTS.find((item) => item.id === productId);
  const range = { from: period.from, to: period.to, unit, timezone: 'Asia/Seoul' };
  const collection = { listedAt: product?.listedAt ?? '', basis: MOCK_COLLECTION_BASIS };
  const scale = PERIOD_SCALE[period.id] ?? 1;
  const uniqueViewers = Math.round(base.uniqueViewers * scale);
  const uniqueBuyers = Math.round(base.uniqueBuyers * scale);
  const conversionRate = rateOf(uniqueBuyers, uniqueViewers);
  const impressionViewers = Math.round(base.impressionViewers * scale);
  const viewRate = rateOf(uniqueViewers, impressionViewers);
  const isHeld = uniqueViewers < SMALL_SAMPLE_MIN_VIEWERS;
  const listedDate = toSeoulDate(product?.listedAt ?? '');
  const trend = base.trend
    ? fixedTrend(unit, period, base.trend[unit], listedDate)
    : mockTrend(
        unit,
        period,
        { viewers: base.uniqueViewers / SOURCE_VIEWERS, buyers: base.uniqueBuyers / SOURCE_BUYERS },
        listedDate,
      );
  const segments = base.cross
    ? mockSegments({ viewers: scale, buyers: scale }, base.cross)
    : mockSegments({
        viewers: (base.uniqueViewers / SOURCE_VIEWERS) * scale,
        buyers: (base.uniqueBuyers / SOURCE_BUYERS) * scale,
      });
  // 직전 칸은 서버처럼 trend의 끝에서 두 번째 칸 그대로다(칸이 둘 미만이면 없다). 칸별 노출 집계가 없어 viewRate는 늘 null이다.
  const previousCell = trend.length >= 2 ? trend[trend.length - 2] : undefined;

  const rankedKeyTargets = rankKeyTargets([
    ...keyTarget(segments.ageGroup, conversionRate),
    ...keyTarget(segments.ageGroupGender, conversionRate),
  ]);
  const proposed: ProposedDashboardMetrics = {
    conversionInterval: wilsonInterval(uniqueBuyers, uniqueViewers),
    previous: previousCell && {
      conversionRate: previousCell.conversionRate,
      uniqueBuyers: previousCell.uniqueBuyers,
      uniqueViewers: previousCell.uniqueViewers,
      viewRate: null,
    },
    impression: { uniqueImpressed: impressionViewers, viewRate },
    pricePosition: base.pricePosition,
    priceSurvey: priceSurveyOf(base.priceSurvey, scale),
    sample: sampleFor(uniqueViewers),
    trendIntervals: trend.flatMap((point) => {
      const interval = wilsonInterval(point.uniqueBuyers, point.uniqueViewers);
      return interval ? [{ period: point.period, ...interval }] : [];
    }),
    segmentIntervals: [...segments.ageGroup, ...segments.gender].flatMap((item) => {
      const interval = wilsonInterval(item.uniqueBuyers, item.uniqueViewers);
      return interval ? [{ group: item.group, ...interval }] : [];
    }),
    segmentRatios: [...segments.ageGroup, ...segments.gender, ...segments.ageGroupGender].map(
      (item) => ({
        group: item.group,
        ratio: segmentRatioOf(item, { viewers: uniqueViewers, buyers: uniqueBuyers }),
      }),
    ),
    keyTargetGroups: rankedKeyTargets.map((candidate) => candidate.group),
  };
  const keyTargetGap = keyTargetGapOf(rankedKeyTargets);
  if (keyTargetGap) proposed.keyTargetGap = keyTargetGap;
  if (base.baseline) {
    proposed.categoryBaseline = categoryBaselineFor(base.baseline, {
      conversionRate,
      interval: proposed.conversionInterval,
      isHeld,
    });
  }
  if (productId === MOCK_COMPANY_PRODUCTS[0].id && period.id === 'all') {
    // Figma 119:2356 서버 판정 카드(ROC-61). 주별·일별 모두 같다.
    proposed.judgements = MOCK_SERVER_JUDGEMENTS;
  }
  if (uniqueViewers < SMALL_SAMPLE_MIN_VIEWERS) {
    // Figma 382:3912: 고른 기간이 소표본이면 서버 판정 카드 5장이 모두 판정 보류다(ROC-61).
    proposed.judgements = smallSampleJudgements({
      uniqueViewers,
      conversionRate,
      interval: proposed.conversionInterval,
      collectionDay: collectionDays(product?.listedAt ?? '', period.to),
    });
  }

  return {
    productId,
    range,
    collection,
    core: {
      views: Math.round(base.views * scale),
      purchases: Math.round(base.purchases * scale),
      uniqueViewers,
      uniqueBuyers,
      smallSample: isHeld,
    },
    conversionRate,
    trend,
    segments,
    proposed,
  };
}

/** 서버의 판정 보류(code insufficient)는 tone이 neutral이다(backend CategoryBaselineRule·PriceCheckRule). */
const HELD_JUDGEMENT: Judgement = { code: 'insufficient', tone: 'neutral', label: '판정 보류' };

/**
 * 소표본(고유 조회자 30명 미만) 기간의 서버 판정 카드(Figma 382:3912). 서버 판정 자리라 목에서 만든다.
 * 소표본이면 카테고리 대비 반응도 판정 보류라 가격 검토 방향도 서버 규칙(backend JudgementLabels.priceBasis)대로 판정 보류다.
 * 가격 평가 응답('비싸다' 비율, FR-039)은 데이터가 없어 근거로 쓰지 않는다.
 */
function smallSampleJudgements(values: {
  uniqueViewers: number;
  conversionRate: number | null;
  interval?: { lower: number; upper: number };
  collectionDay: number;
}): ServerJudgement[] {
  const { uniqueViewers, conversionRate, interval, collectionDay } = values;
  const rate = [
    `전환율 ${formatRate(conversionRate)}`,
    interval && `(95% 구간 ${formatRate(interval.lower)}~${formatRate(interval.upper)})`,
  ]
    .filter(Boolean)
    .join(' ');
  return [
    {
      key: 'sample',
      label: '표본 충분도',
      basis: `고유 조회자 ${uniqueViewers}명 (${SMALL_SAMPLE_MIN_VIEWERS}명 미만)`,
    },
    { key: 'category', label: '카테고리 대비 반응', basis: `${rate} · 표본 부족` },
    { key: 'trend', label: '기간 추이', basis: `수집 ${collectionDay}일째 · 표본 부족` },
    {
      key: 'target',
      label: '핵심 타깃',
      basis: `모든 고객군 ${SMALL_SAMPLE_MIN_VIEWERS}명 미만 · 고객군별 결론 없음`,
    },
    {
      key: 'price',
      label: '가격 검토 방향',
      basis: '카테고리 대비 반응을 판정하지 않아 가격 방향도 판정하지 않습니다.',
    },
  ].map((card) => ({ ...card, judgement: HELD_JUDGEMENT }));
}

/** 첫 상품 전체 기간의 서버 판정 카드(Figma 119:2357~119:2377 문구, 가격 카드는 서버 규칙 원문) */
const MOCK_SERVER_JUDGEMENTS: ServerJudgement[] = [
  {
    key: 'sample',
    label: '표본 충분도',
    judgement: { tone: 'positive', label: '판정 가능' },
    basis: '고유 조회자 214명 (100명 이상)',
  },
  {
    key: 'category',
    label: '카테고리 대비 반응',
    judgement: { code: 'higher', tone: 'positive', label: '높음' },
    basis: '전환율 구간 하한 27.2% > 기존 상품 평균 22.0%',
  },
  {
    key: 'trend',
    label: '기간 추이',
    judgement: { tone: 'caution', label: '안정' },
    basis: '1주차 32.3% → 3주차 22.9%, 구간 겹침 · 1주차 조회자 비중 38%',
  },
  {
    key: 'target',
    label: '핵심 타깃',
    judgement: { tone: 'positive', label: '후보 있음' },
    // 서버 규칙(backend JudgementLabels.targetCandidatesBasis): 후보는 전환율 높은 순이고, 후보가 2개 이상이면 1·2위 결과 문장이 끝에 붙는다.
    // 이 목의 keyTargetGap은 distinct(20대 여성 54.2% − 20대 45.1% = 9.1%p)라 "이상이라 차이가 있습니다"다.
    basis:
      '20대·여, 20대: 조회자 30명 이상, 전체 전환율 대비 1.2배 이상, 95% 구간 하한이 전체 전환율(33.2%)보다 높습니다. 상위 두 후보의 전환율 차이가 기준 1%p 이상이라 차이가 있습니다.',
  },
  {
    key: 'price',
    label: '가격 검토 방향',
    // 이 목의 category 판정이 higher(낮지 않음)라 서버 규칙(backend PriceCheckRule)상 price는 no_signal이다. 문구는 backend JudgementLabels 원문이다.
    judgement: { code: 'no_signal', tone: 'neutral', label: '점검 신호 없음' },
    basis: '카테고리 대비 반응이 낮지 않아 가격 점검 신호가 없습니다.',
  },
];
