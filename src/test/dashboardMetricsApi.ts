import { vi } from 'vitest';
import { METRICS_PRODUCT_NOT_FOUND_CODE } from '../api/productMetrics';
import {
  MOCK_COMPANY_PRODUCTS,
  MOCK_TODAY,
  mockProductMetrics,
} from '../pages/dashboard/dashboardMocks';
import { productPeriodOptions } from '../pages/dashboard/dashboardPeriods';
import type {
  Judgement,
  ProductMetrics,
  ProposedDashboardMetrics,
  ServerJudgement,
  TrendUnit,
} from '../pages/dashboard/dashboardTypes';
import { createInsightApiReply } from './insightApi';
import type { MockInsightRecords } from '../pages/insights/insightMocks';
import { errorBody, mockApi, type MockApiCall, type MockApiReply } from './mockApi';

const METRICS_URL = /^\/company\/products\/([^/]+)\/metrics\?(.*)$/;
const PRODUCT_LIST_URL = /^\/company\/products(\?.*)?$/;

/** 지표 요청의 상품 id와 조건. 지표 요청이 아니면 null. */
export function parseMetricsCall(call: MockApiCall) {
  const match = METRICS_URL.exec(call.url);
  if (call.method !== 'GET' || !match) return null;
  const params = new URLSearchParams(match[2]);
  return {
    productId: decodeURIComponent(match[1]),
    from: params.get('from') ?? '',
    to: params.get('to') ?? '',
    unit: params.get('unit') as TrendUnit,
  };
}

/** 상품 목록 요청이면 cursor·size, 아니면 null. */
export function parseProductListCall(call: MockApiCall) {
  const match = PRODUCT_LIST_URL.exec(call.url);
  if (call.method !== 'GET' || !match) return null;
  const params = new URLSearchParams(match[1]?.slice(1));
  return { cursor: params.get('cursor'), size: params.get('size') };
}

/**
 * 서버(ProposedMetricsBuilder)가 sample에 담는 판정. 문구는 서버 임시 문구다:
 * 30명 미만 판정 보류, 30~99명 예비, 100명 이상 판정 가능.
 */
function wireSampleJudgement(uniqueViewers: number): { judgement: Judgement; label: string } {
  if (uniqueViewers >= 100) {
    return {
      judgement: { code: 'judgeable', tone: 'positive', label: '판정 가능' },
      label: '표본 판정 가능 (100명 이상)',
    };
  }
  if (uniqueViewers >= 30) {
    return {
      judgement: { code: 'preliminary', tone: 'neutral', label: '예비' },
      label: '표본 예비 (30명 이상 100명 미만)',
    };
  }
  return {
    judgement: { code: 'insufficient', tone: 'caution', label: '판정 보류' },
    label: '표본 판정 보류 (30명 미만)',
  };
}

/** 서버가 가격 먼저 점검으로 보는 가격 차이 기준(rocket.dashboard.price-check-diff-rate 기본값, ADR-029 제안). */
const PRICE_CHECK_DIFF_RATE = 0.15;

const HELD: Judgement = { code: 'insufficient', tone: 'neutral', label: '판정 보류' };

/** 판정 카드 category: categoryBaseline이 없으면(null) 비교할 수 없어 판정 보류다. 문구는 서버 임시 문구다. */
function wireCategoryCard(proposed: ProposedDashboardMetrics): ServerJudgement {
  const judgement = proposed.categoryBaseline?.judgement ?? HELD;
  return {
    key: 'category',
    label: '카테고리 대비 반응',
    judgement,
    basis:
      judgement.code === 'insufficient'
        ? '비교 기준이 부족해 판정하지 않습니다.'
        : '이 상품 전환율의 95% 구간을 같은 카테고리 기존 상품 평균과 비교했습니다.',
  };
}

/** 판정 카드 price: category가 낮음이고 가격 차이가 기준 이상이면 가격 먼저 점검. category 보류나 가격 위치 없음은 판정 보류. */
function wirePriceCard(proposed: ProposedDashboardMetrics): ServerJudgement {
  const category = proposed.categoryBaseline?.judgement.code;
  const price = proposed.pricePosition;
  let judgement: Judgement = HELD;
  if (category !== undefined && category !== 'insufficient' && price) {
    judgement =
      category === 'lower' && price.diffRate >= PRICE_CHECK_DIFF_RATE
        ? { code: 'check_price', tone: 'caution', label: '가격 먼저 점검' }
        : { code: 'no_signal', tone: 'neutral', label: '점검 신호 없음' };
  }
  return {
    key: 'price',
    label: '가격 검토 방향',
    judgement,
    basis: '카테고리 대비 반응과 카테고리 중앙값 대비 가격 차이로 정했습니다.',
  };
}

/** 서버가 늘 주는 판정 카드 5장(sample → category → trend → target → price). */
function wireJudgements(
  metrics: ProductMetrics,
  proposed: ProposedDashboardMetrics,
): ServerJudgement[] {
  const { uniqueViewers } = metrics.core;
  const sample = wireSampleJudgement(uniqueViewers).judgement;
  const groups = proposed.keyTargetGroups ?? [];
  const isHeld = uniqueViewers < 30;
  const target: Judgement = isHeld
    ? { code: 'insufficient', tone: 'neutral', label: '판정 보류' }
    : groups.length > 0
      ? { code: 'candidates', tone: 'positive', label: `후보 ${groups.length}개` }
      : { code: 'none', tone: 'neutral', label: '후보 없음' };
  return [
    {
      key: 'sample',
      label: '표본 충분도',
      judgement: sample,
      basis: `고른 기간의 고유 조회자 ${uniqueViewers}명입니다.`,
    },
    wireCategoryCard(proposed),
    {
      key: 'trend',
      label: '기간 추이',
      judgement: { code: 'flat', tone: 'neutral', label: '변화 판정 없음' },
      basis: '첫 주와 마지막 주의 전환율 95% 구간이 겹쳐 변화를 판정하지 않습니다.',
    },
    {
      key: 'target',
      label: '핵심 타깃',
      judgement: target,
      basis: groups.length > 0 ? groups.join(', ') : '고객군별 결론을 내리지 않습니다.',
    },
    wirePriceCard(proposed),
  ];
}

/**
 * 목 지표(ADR-040 제안 모양)를 서버가 실제로 보내는 proposed 모양으로 바꾼다(backend ProductMetricsResponse.Proposed):
 * impression은 uniqueImpressed, 판정에는 code, 가격 위치에는 단위가 있고, 판정 카드는 category·price까지 5장이다.
 * 계산할 수 없는 블록은 키를 두고 null이다. 추이·고객군 구간은 조회자 0명 칸을 lower·upper null로 낸다.
 */
function wireProposed(metrics: ProductMetrics): unknown {
  const proposed = metrics.proposed;
  if (!proposed) return undefined;
  const { judgement, label } = wireSampleJudgement(metrics.core.uniqueViewers);
  const intervalOf = (period: string) => proposed.trendIntervals?.find((i) => i.period === period);
  const groupInterval = (group: string) =>
    proposed.segmentIntervals?.find((i) => i.group === group);
  return {
    conversionInterval: proposed.conversionInterval ?? null,
    previous: proposed.previous ?? null,
    impression: proposed.impression ?? null,
    categoryBaseline: proposed.categoryBaseline ?? null,
    pricePosition: proposed.pricePosition ?? null,
    sample: { judgement, label, shortLabel: judgement.label },
    trendIntervals: metrics.trend.map((point) => ({
      period: point.period,
      lower: intervalOf(point.period)?.lower ?? null,
      upper: intervalOf(point.period)?.upper ?? null,
    })),
    segmentIntervals: [...metrics.segments.ageGroup, ...metrics.segments.gender].map((cell) => ({
      group: cell.group,
      lower: groupInterval(cell.group)?.lower ?? null,
      upper: groupInterval(cell.group)?.upper ?? null,
    })),
    // 서버는 17칸 배수를 늘 주고, 후보가 2개 미만이면 keyTargetGap은 null이다(backend ROC-212).
    segmentRatios: proposed.segmentRatios ?? [],
    keyTargetGroups: proposed.keyTargetGroups ?? [],
    keyTargetGap: proposed.keyTargetGap ?? null,
    judgements: wireJudgements(metrics, proposed),
    // 서버는 priceSurvey를 늘 객체로 준다(응답이 없어도 수 0·비율 null·smallSample true, backend ROC-317).
    priceSurvey: proposed.priceSurvey,
  };
}

/**
 * 서버가 보낼 모양의 지표 응답 본문. 목 지표를 JSON으로 거쳐 값만 남기고 proposed는 서버 모양(wireProposed)으로 바꾼다.
 * 요청 기간이 그 상품의 기간 선택지(전체·최근 2주·최근 1주, 내린 상품은 내린 날까지)와 같으면 그 기간의 목 값이고,
 * 아니면 없는 기간이라 undefined다.
 */
export function metricsWireBody(
  productId: string,
  from: string,
  to: string,
  unit: TrendUnit,
): ProductMetrics | undefined {
  const product = MOCK_COMPANY_PRODUCTS.find((item) => item.id === productId);
  if (!product) return undefined;
  const period = productPeriodOptions(product, MOCK_TODAY).find(
    (item) => item.from === from && item.to === to,
  );
  const metrics = period && mockProductMetrics(productId, period, unit);
  if (!metrics) return undefined;
  const wire = JSON.parse(JSON.stringify(metrics)) as ProductMetrics;
  const proposed = wireProposed(wire);
  delete wire.proposed;
  return proposed ? ({ ...wire, proposed } as ProductMetrics) : wire;
}

/** 서버가 보낼 모양의 상품 목록 본문(한 쪽). 목 상품 전체를 한 쪽에 담고 nextCursor는 null이다. */
export function productListWireBody() {
  return { items: JSON.parse(JSON.stringify(MOCK_COMPANY_PRODUCTS)) as unknown, nextCursor: null };
}

export interface DashboardApiOptions {
  /** 상품 목록 요청에 답한다. undefined를 돌려주면 기본 응답(목 상품 전체 한 쪽). */
  products?: (
    request: NonNullable<ReturnType<typeof parseProductListCall>>,
    call: MockApiCall,
  ) => MockApiReply | undefined;
  /** AI 인사이트 요청(접수·작업 조회·생성 기록)에 답한다. undefined를 돌려주면 기본 목 응답(createInsightApiReply). */
  insights?: (call: MockApiCall) => MockApiReply | undefined;
  /** AI 인사이트 가짜 서버의 생성 기록과 서버 시계(createMockInsightRecords). 없으면 목 기본 기록과 브라우저 시계다. */
  insightRecords?: MockInsightRecords;
}

/**
 * 대시보드 가짜 서버. 서버 시계를 목 기준일(MOCK_TODAY, Asia/Seoul 낮)로 고정하고(restore가 되돌린다, 날짜만 고정하고 타이머는 그대로),
 * 상품 목록(GET /company/products)과 목 상품 id의 지표를 서버 응답 모양으로 돌려준다. 없는 상품·기간은 404 PRODUCT_NOT_FOUND다.
 * override가 지표 요청에, options.products가 상품 목록 요청에 응답을 돌려주면 그것을 쓴다(오류·특정 본문 시나리오).
 */
export function serveDashboardMetrics(
  override?: (
    request: NonNullable<ReturnType<typeof parseMetricsCall>>,
    call: MockApiCall,
  ) => MockApiReply | undefined,
  options: DashboardApiOptions = {},
) {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${MOCK_TODAY}T03:00:00Z`));
  const insightApiReply = createInsightApiReply({ records: options.insightRecords });
  const api = mockApi(async (call) => {
    // AI 인사이트 탭(접수·작업 조회·생성 기록)도 같은 가짜 서버가 답한다(ROC-62).
    const insightReply = options.insights?.(call) ?? (await insightApiReply(call));
    if (insightReply) return insightReply;
    const listRequest = parseProductListCall(call);
    if (listRequest) {
      return options.products?.(listRequest, call) ?? { status: 200, data: productListWireBody() };
    }
    const request = parseMetricsCall(call);
    if (!request) throw new Error(`예상하지 못한 요청: ${call.method} ${call.url}`);
    const overridden = override?.(request, call);
    if (overridden) return overridden;
    const body = metricsWireBody(request.productId, request.from, request.to, request.unit);
    return body
      ? { status: 200, data: body }
      : {
          status: 404,
          data: errorBody(METRICS_PRODUCT_NOT_FOUND_CODE, '상품을 찾을 수 없습니다.'),
        };
  });
  return {
    calls: api.calls,
    restore() {
      api.restore();
      vi.useRealTimers();
    },
  };
}
