import { AGE_GROUPS, crossGroup, GENDERS, SMALL_SAMPLE_MIN_VIEWERS } from './dashboardGroups';
import type {
  CompanyProduct,
  DashboardPeriod,
  ProductMetrics,
  ProposedDashboardMetrics,
  SegmentMetric,
  TrendPoint,
  TrendUnit,
} from './dashboardTypes';

/*
 * ROC-53 목데이터. API를 부르지 않고 화면만 그리기 위한 값이며, 상품 목록(BE-API §7)·지표(§10) 연동 때 지운다.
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
    categoryPath: '가공식품 > 라면/면류 > 비빔면',
  },
  {
    id: '2b6f0e10-0000-4000-8000-000000000002',
    name: '저당 초코 그래놀라바',
    price: 1800,
    status: 'listed',
    listedAt: '2026-10-11T15:00:00Z',
    productDraftId: '5c2b0a10-0000-4000-8000-000000000012',
    categoryPath: '가공식품 > 과자/떡/베이커리 > 쿠키',
  },
  {
    id: '2b6f0e10-0000-4000-8000-000000000003',
    name: '흑임자 두유 라떼',
    price: 2500,
    status: 'hidden',
    listedAt: '2026-10-04T15:00:00Z',
    productDraftId: '5c2b0a10-0000-4000-8000-000000000013',
    categoryPath: '가공식품 > 우유/두유/요거트 > 두유',
  },
];

/** 기간 선택지. 운영 기간 안에서 전체·최근 2주·최근 1주(Asia/Seoul 날짜). */
export const MOCK_DASHBOARD_PERIODS: readonly DashboardPeriod[] = [
  { id: 'all', from: '2026-10-05', to: '2026-10-25' },
  { id: 'last-2-weeks', from: '2026-10-12', to: '2026-10-25' },
  { id: 'last-week', from: '2026-10-19', to: '2026-10-25' },
];

interface MockBase {
  uniqueViewers: number;
  uniqueBuyers: number;
  purchases: number;
  views: number;
  impressionViewers: number;
  /** 직전 기간 대비 변화(주별·일별) */
  delta: Record<
    TrendUnit,
    { conversion: number; buyers: number; viewers: number; viewRate: number }
  >;
  baseline?: { categoryName: string; conversionRate: number };
  pricePosition?: ProposedDashboardMetrics['pricePosition'];
}

const BASES: Record<string, MockBase> = {
  [MOCK_COMPANY_PRODUCTS[0].id]: {
    uniqueViewers: 214,
    uniqueBuyers: 71,
    purchases: 81,
    views: 268,
    impressionViewers: 780,
    delta: {
      week: { conversion: -0.051, buyers: -8, viewers: -16, viewRate: -0.003 },
      day: { conversion: 0.039, buyers: 2, viewers: 12, viewRate: 0.197 },
    },
    baseline: { categoryName: '비빔면', conversionRate: 0.22 },
    pricePosition: { diffRate: 0.094, averagePrice: 4480, refLowPrice: 3900, refHighPrice: 5200 },
  },
  [MOCK_COMPANY_PRODUCTS[1].id]: {
    uniqueViewers: 96,
    uniqueBuyers: 18,
    purchases: 19,
    views: 120,
    impressionViewers: 410,
    delta: {
      week: { conversion: 0.021, buyers: 3, viewers: 9, viewRate: 0.012 },
      day: { conversion: -0.012, buyers: -1, viewers: -2, viewRate: -0.04 },
    },
    baseline: { categoryName: '쿠키', conversionRate: 0.21 },
    // 가격 위치는 비워 "카드 일부 없음" 모양을 보인다(해당 카드를 그리지 않음).
  },
  [MOCK_COMPANY_PRODUCTS[2].id]: {
    uniqueViewers: 58,
    uniqueBuyers: 9,
    purchases: 9,
    views: 70,
    impressionViewers: 300,
    delta: {
      week: { conversion: -0.01, buyers: -1, viewers: -4, viewRate: -0.01 },
      day: { conversion: 0, buyers: 0, viewers: 1, viewRate: 0.002 },
    },
  },
};

/** 기간 길이 비율(전체 3주 기준). 목에서 조건을 바꾸면 숫자가 바뀌게 하려는 것이다. */
const PERIOD_SCALE: Record<string, number> = { all: 1, 'last-2-weeks': 0.62, 'last-week': 0.33 };

function judgementForRatio(ratio: number) {
  if (ratio >= 1.2) return { tone: 'positive' as const, label: '높음' };
  if (ratio <= 0.8) return { tone: 'negative' as const, label: '낮음' };
  return { tone: 'neutral' as const, label: '비슷' };
}

function sampleFor(uniqueViewers: number): ProposedDashboardMetrics['sample'] {
  if (uniqueViewers >= 100) {
    return {
      judgement: { tone: 'positive', label: '판정 가능' },
      label: '표본 판정 가능 (100명 이상)',
      shortLabel: '판정 가능',
    };
  }
  return {
    judgement: { tone: 'caution', label: '표본 적음' },
    label: '표본 적음 (100명 미만)',
    shortLabel: '표본 적음',
  };
}

/** 서버처럼 비율을 소수 셋째 자리로 반올림한다(지표 정의 6절). */
function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function rateOf(buyers: number, viewers: number): number | null {
  return viewers > 0 ? round3(buyers / viewers) : null;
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
const DAY_MS = 24 * 60 * 60 * 1000;

function addDays(date: string, days: number): string {
  const time = Date.UTC(
    Number(date.slice(0, 4)),
    Number(date.slice(5, 7)) - 1,
    Number(date.slice(8, 10)),
  );
  return new Date(time + days * DAY_MS).toISOString().slice(0, 10);
}

/** 진열일(Asia/Seoul 날짜) */
function listedDate(listedAt: string): string {
  return new Date(Date.parse(listedAt) + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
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
function mockSegments(scale: Scale) {
  const cells = CROSS.map((row) => row.map((cell) => scaled(cell, scale)));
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
function keyTarget(items: SegmentMetric[], overall: number | null): string[] {
  if (overall === null) return [];
  const best = items
    .filter((item) => !item.smallSample && item.rate !== null)
    .sort((a, b) => (b.rate ?? 0) - (a.rate ?? 0))[0];
  return best && (best.rate ?? 0) >= overall * KEY_TARGET_RATIO ? [best.group] : [];
}

/** 목 지표 조회. 없는 상품이면 undefined. */
export function mockProductMetrics(
  productId: string,
  period: DashboardPeriod,
  unit: TrendUnit,
): ProductMetrics | undefined {
  const base = BASES[productId];
  if (!base) return undefined;
  const scale = PERIOD_SCALE[period.id] ?? 1;
  const uniqueViewers = Math.round(base.uniqueViewers * scale);
  const uniqueBuyers = Math.round(base.uniqueBuyers * scale);
  const conversionRate = rateOf(uniqueBuyers, uniqueViewers);
  const impressionViewers = Math.round(base.impressionViewers * scale);
  const viewRate = rateOf(uniqueViewers, impressionViewers);
  const product = MOCK_COMPANY_PRODUCTS.find((item) => item.id === productId);
  const trend = mockTrend(
    unit,
    period,
    { viewers: base.uniqueViewers / SOURCE_VIEWERS, buyers: base.uniqueBuyers / SOURCE_BUYERS },
    listedDate(product?.listedAt ?? ''),
  );
  const segments = mockSegments({
    viewers: (base.uniqueViewers / SOURCE_VIEWERS) * scale,
    buyers: (base.uniqueBuyers / SOURCE_BUYERS) * scale,
  });
  const delta = base.delta[unit];

  const proposed: ProposedDashboardMetrics = {
    conversionInterval: wilsonInterval(uniqueBuyers, uniqueViewers),
    previous: {
      conversionRate: conversionRate === null ? null : round3(conversionRate - delta.conversion),
      uniqueBuyers: uniqueBuyers - delta.buyers,
      uniqueViewers: uniqueViewers - delta.viewers,
      viewRate: viewRate === null ? null : round3(viewRate - delta.viewRate),
    },
    impression: { uniqueViewers: impressionViewers, viewRate },
    pricePosition: base.pricePosition,
    sample: sampleFor(uniqueViewers),
    trendIntervals: trend.flatMap((point) => {
      const interval = wilsonInterval(point.uniqueBuyers, point.uniqueViewers);
      return interval ? [{ period: point.period, ...interval }] : [];
    }),
    segmentIntervals: [...segments.ageGroup, ...segments.gender].flatMap((item) => {
      const interval = wilsonInterval(item.uniqueBuyers, item.uniqueViewers);
      return interval ? [{ group: item.group, ...interval }] : [];
    }),
    keyTargetGroups: [
      ...keyTarget(segments.ageGroup, conversionRate),
      ...keyTarget(segments.ageGroupGender, conversionRate),
    ],
  };
  if (base.baseline && conversionRate !== null) {
    const ratio = Math.round((conversionRate / base.baseline.conversionRate) * 100) / 100;
    proposed.categoryBaseline = {
      ...base.baseline,
      ratio,
      judgement: judgementForRatio(ratio),
    };
  }
  if (productId === MOCK_COMPANY_PRODUCTS[0].id && period.id === 'all') {
    // Figma 116:2004 한 줄 요약(서버/AI 결론 자리). 주별·일별 모두 같은 문장이다.
    proposed.summary = [
      { text: '조회자 ' },
      { text: '214명', emphasis: true },
      { text: ' 중 ' },
      { text: '33.2%', emphasis: true },
      { text: '가 가상 구매해 비빔면 기존 상품 평균의 ' },
      { text: '1.51배', emphasis: true },
      { text: ' 반응을 보였고 ' },
      { text: '20대 여성', emphasis: true },
      { text: '에서 가장 강했지만, 주별 전환율은 ' },
      { text: '32.3%', emphasis: true },
      { text: '에서 ' },
      { text: '22.9%', emphasis: true },
      { text: '로 매주 낮아졌습니다.' },
    ];
  }

  return {
    productId,
    range: { from: period.from, to: period.to, unit, timezone: 'Asia/Seoul' },
    collection: {
      listedAt: product?.listedAt ?? '',
      basis: 'listedAt',
    },
    core: {
      views: Math.round(base.views * scale),
      purchases: Math.round(base.purchases * scale),
      uniqueViewers,
      uniqueBuyers,
    },
    conversionRate,
    trend,
    segments,
    proposed,
  };
}

/** 목 조회 지연. 실제 조회처럼 로딩 상태가 잠깐 보이게 한다. */
const MOCK_DELAY_MS = 300;

function delay<T>(value: T): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), MOCK_DELAY_MS));
}

/** 목 상품 목록 조회(BE-API §7 GET /company/products 자리). */
export function fetchMockCompanyProducts(): Promise<readonly CompanyProduct[]> {
  return delay(MOCK_COMPANY_PRODUCTS);
}

/** 목 지표 조회(BE-API §10 GET /company/products/{productId}/metrics 자리). 없는 상품이면 null. */
export function fetchMockProductMetrics(
  productId: string,
  period: DashboardPeriod,
  unit: TrendUnit,
): Promise<ProductMetrics | null> {
  return delay(mockProductMetrics(productId, period, unit) ?? null);
}
