import type {
  CompanyProduct,
  DashboardPeriod,
  ProductMetrics,
  ProposedDashboardMetrics,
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
  /** 전환율에서 95% 구간 아래·위까지 거리 */
  interval: [number, number];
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
    interval: [0.0598, 0.0652],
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
    interval: [0.07, 0.09],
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
    interval: [0.08, 0.1],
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
  const conversionRate = uniqueViewers > 0 ? uniqueBuyers / uniqueViewers : null;
  const impressionViewers = Math.round(base.impressionViewers * scale);
  const viewRate = impressionViewers > 0 ? uniqueViewers / impressionViewers : null;
  const delta = base.delta[unit];

  const proposed: ProposedDashboardMetrics = {
    conversionInterval:
      conversionRate === null
        ? undefined
        : {
            lower: Math.max(0, conversionRate - base.interval[0]),
            upper: Math.min(1, conversionRate + base.interval[1]),
          },
    previous: {
      conversionRate: conversionRate === null ? null : conversionRate - delta.conversion,
      uniqueBuyers: uniqueBuyers - delta.buyers,
      uniqueViewers: uniqueViewers - delta.viewers,
      viewRate: viewRate === null ? null : viewRate - delta.viewRate,
    },
    impression: { uniqueViewers: impressionViewers, viewRate },
    pricePosition: base.pricePosition,
    sample: sampleFor(uniqueViewers),
  };
  if (base.baseline && conversionRate !== null) {
    const ratio = conversionRate / base.baseline.conversionRate;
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
      listedAt: MOCK_COMPANY_PRODUCTS.find((p) => p.id === productId)?.listedAt ?? '',
      basis: 'listedAt',
    },
    core: {
      views: Math.round(base.views * scale),
      purchases: Math.round(base.purchases * scale),
      uniqueViewers,
      uniqueBuyers,
    },
    conversionRate,
    trend: [],
    segments: { ageGroup: [], gender: [], ageGroupGender: [] },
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
