import { ApiError } from '../../api/apiError';
import { createUuidV4 } from '../../utils/uuid';
import { formatPrice } from '../../components/shop/formatPrice';
import { formatCount, formatRate } from '../dashboard/dashboardFormat';
import {
  hasCollectedData,
  isSmallSample,
  SMALL_SAMPLE_MIN_VIEWERS,
} from '../dashboard/dashboardGroups';
import { MOCK_COMPANY_PRODUCTS, mockProductMetrics } from '../dashboard/dashboardMocks';
import { collectionDays, DEFAULT_PERIOD_ID, toSeoulDate } from '../dashboard/dashboardPeriods';
import type {
  DashboardPeriod,
  ProductMetrics,
  ProposedDashboardMetrics,
  TrendUnit,
} from '../dashboard/dashboardTypes';
import { formatReportSpan } from './insightFormat';
import type {
  AiError,
  InsightEvidence,
  InsightHistoryItem,
  InsightJob,
  InsightResult,
} from './insightTypes';
import type { InsightHistoryApi } from './useInsightHistory';
import { type InsightJobApi, jobKey } from './useInsightJob';

/*
 * ROC-61 목데이터. API를 부르지 않고 작업 상태만 흉내 낸다. 인사이트 연동(ROC-62) 뒤에는 화면 기본값이 아니라 테스트·상태 미리보기(pages/dev) 픽스처로만 쓴다.
 * 완료 리포트 문장·숫자는 Figma v2 507:4691(ROC-229, 첫 상품 전체 기간) 그대로다. 가격 숫자는 mockInsightMetrics의 가격 위치와 같다.
 * 문장은 AIR-008을 지킨다: 적정가 확정·구매력 단정·출시 성공 보장 표현이 없고, 소표본 고객군으로 결론 내리지 않는다.
 */

export const MOCK_RUNNING_TRACE_ID = 'run-a7k3m9x2p4';

export const MOCK_INSIGHT_RESULT: InsightResult = {
  traceId: 'run-q8w2e5r1t9',
  attempts: 2,
  insight: {
    conclusion:
      '기존 비빔면보다 반응이 높지만, 반응이 이어지는지 3주 더 확인한 뒤 판단하세요. 가상 구매 결과라 실제 구매보다 높게 나올 수 있고, 타깃은 20대 여성부터 검증하며 가격은 점검 신호가 없습니다.',
    summary:
      '3주 동안 조회자 214명 중 71명이 가상 구매해 전환율은 33.2%(95% 구간 27.2~39.7%)입니다. 구간 하한도 기존 비빔면 평균 22.0%보다 높아 카테고리 대비 반응은 ‘높음’으로 판정됐습니다. 다만 가상 구매라 실제 구매에서는 이보다 낮을 수 있습니다.',
    evidence: [
      { metric: '고유 조회자 수', value: 214, unit: 'count' },
      { metric: '고유 가상 구매자 수', value: 71, unit: 'count' },
      { metric: '가상 구매 전환율', value: 0.332, unit: 'rate' },
      { metric: '기존 상품 대비 상대 반응', value: 1.51, unit: 'times' },
      { metric: '다른 테스트 상품 평균 전환율', value: 0.239, unit: 'rate' },
      { metric: '20대·여 가상 구매 전환율', value: 0.542, unit: 'rate' },
      { metric: '노출 대비 조회율', value: 0.274, unit: 'rate' },
      { metric: '카테고리 중앙값 대비 가격 차이', value: 0.083, unit: 'rate' },
    ],
    target:
      '20대 여성이 핵심 타깃 후보입니다. 조회자 48명 중 54.2%가 가상 구매해 전체의 1.63배이고, 구간 하한 40.3%도 전체 전환율보다 높습니다. 20대 전체(45.1%)도 후보라서 20대를 함께 보되, 주별 반응이 이어지는지 확인한 뒤 좁히는 편이 안전합니다.',
    improve:
      '가격 점검 신호는 없습니다. 테스트 상품 100g당 가격은 942원으로 카테고리 100g당 중앙값 870원보다 8.3% 높고, 카테고리 상품 절반가량이 760~1,010원 사이입니다. 가격보다 반응이 이어지는지 확인하는 것이 먼저입니다.',
    limit:
      '연령대×성별 고객군 중 고유 조회자 30명 미만인 곳이 많아 세부 해석에 한계가 있습니다. 10대·50대 이상은 소표본이라 결론에 쓰지 않았고, 30대 남성(28명)과 40대도 아직 판정할 수 없습니다.',
    risk: '주별 전환율은 32.3%, 27.9%, 22.9%였지만 첫 주와 마지막 주의 95% 구간이 겹쳐 기간 추이는 ‘변화 판정 없음’입니다. 신상 효과가 줄어드는 중인지는 아직 알 수 없어 같은 흐름이 이어지는지 확인이 필요합니다. 가상 구매는 실제 결제와 다를 수 있습니다.',
    next: [
      '3주 더 수집해 주별 전환율이 기존 평균 근처로 내려가는지 확인합니다.',
      '30·40대 남성 조회자를 각각 30명 이상 모아 타깃 범위를 다시 판정합니다.',
      '노출 대비 조회율이 27.4%에 그친 원인을 상품명과 대표 이미지를 바꾼 두 버전으로 비교합니다.',
    ],
  },
  checks: {
    schema: 'pass',
    numbers: 'pass',
    bannedPhrases: 'pass',
    smallSample: 'pass',
    judgement: 'pass',
  },
  failedAttempts: [{ attempt: 1, reasons: ['금지 표현: 성공을 보장'] }],
  generatedAt: '2026-10-26T00:12:00Z',
};

/**
 * AI 인사이트 v2 화면용 첫 상품 가격 위치(Figma 507:4729, ROC-229). 100g당 942원(4,900원 · 520g)이 카테고리 100g당 중앙값 870원보다 8.3% 높다.
 * 대시보드 목(Figma 116:2052·119:2381의 +9.4% · 4,480원)은 그대로 두고 인사이트 화면 목에서만 덮어쓴다(사용자 결정).
 */
const MOCK_INSIGHT_PRICE_POSITION = {
  diffRate: 0.083,
  medianPrice: 870,
  p25Price: 760,
  p75Price: 1010,
  unitPrice: 942,
  amountUnit: 'g',
} as const;

/**
 * 위 가격 위치에 맞춘 판정 카드 가격 판정(Figma 507:4728). 이 상품은 카테고리 대비 반응이 높음이라 서버 규칙(backend PriceCheckRule)상 no_signal이고,
 * 문구는 backend JudgementLabels 원문이다. 가격 평가('비싸다' 비율, FR-039)는 데이터가 없어 근거로 쓰지 않는다.
 */
const MOCK_INSIGHT_PRICE_JUDGEMENT = {
  code: 'no_signal',
  tone: 'neutral',
  label: '점검 신호 없음',
} as const;
const MOCK_INSIGHT_PRICE_BASIS = '카테고리 대비 반응이 낮지 않아 가격 점검 신호가 없습니다.';

/**
 * AI 인사이트 화면 목 지표. 대시보드 목 지표(mockProductMetrics)에서 첫 상품의 가격 위치와 판정 카드 가격 근거만 v2 숫자로 바꾼다.
 * 그 밖의 상품·값은 대시보드 목과 같다.
 */
export function mockInsightMetrics(
  productId: string,
  period: DashboardPeriod,
  unit: TrendUnit,
): ProductMetrics | undefined {
  const metrics = mockProductMetrics(productId, period, unit);
  const proposed = metrics?.proposed;
  if (!metrics || !proposed?.pricePosition || productId !== MOCK_COMPANY_PRODUCTS[0].id) {
    return metrics;
  }
  return {
    ...metrics,
    proposed: {
      ...proposed,
      pricePosition: { ...MOCK_INSIGHT_PRICE_POSITION },
      judgements: proposed.judgements?.map((item) =>
        item.key === 'price'
          ? {
              ...item,
              judgement: { ...MOCK_INSIGHT_PRICE_JUDGEMENT },
              basis: MOCK_INSIGHT_PRICE_BASIS,
            }
          : item,
      ),
    },
  };
}

/**
 * 생성 기록 목의 "지금"(ROC-229). Figma 507:4691 "2026-10-26 09:12 생성 · 오늘"이 오늘인 시각(한국 시간 10-26 12:00).
 * 상태 미리보기·테스트가 이 시각을 넘겨 오늘 만든 기록이 있는 화면을 그린다.
 */
export const MOCK_INSIGHT_NOW = '2026-10-26T03:00:00Z';

/**
 * 첫 상품 전체 기간의 생성 기록 3건(최신순): 오늘 1건, 지난날 2건.
 * 오늘 기록의 결과는 MOCK_INSIGHT_RESULT이고, 지난 기록은 같은 문장에 실행 ID·생성 시각만 다르다.
 */
export const MOCK_INSIGHT_HISTORY: readonly InsightHistoryItem[] = [
  {
    id: '6f1c2a90-3d4b-4e8f-9a21-7b5c0d9e8f13',
    generatedAt: '2026-10-26T00:12:00Z',
    traceId: 'run-q8w2e5r1t9',
  },
  {
    id: '2b7e4d16-8c3a-4f05-b1d9-5e6a7c8b9d20',
    generatedAt: '2026-10-25T01:40:00Z',
    traceId: 'run-p3k8d1m6v2',
  },
  {
    id: '9a3f5c27-1e8d-4b6a-8c04-2d7e9f1a3b46',
    generatedAt: '2026-10-24T05:05:00Z',
    traceId: 'run-h7c2x9n4b5',
  },
];

/** 오늘 만든 기록이 없는 경우(Figma 517:5036 "지난 기록") */
export const MOCK_INSIGHT_PAST_HISTORY: readonly InsightHistoryItem[] =
  MOCK_INSIGHT_HISTORY.slice(1);

/** 생성 기록 한 건의 결과(상세 응답). 문장은 MOCK_INSIGHT_RESULT와 같고 실행 ID·생성 시각만 그 기록 값이다. */
export function mockHistoryResult(item: InsightHistoryItem): InsightResult {
  return { ...MOCK_INSIGHT_RESULT, traceId: item.traceId, generatedAt: item.generatedAt };
}

const SEOUL_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** 접수일(한국 시간)의 다음 자정(ISO UTC). 서버가 같은 날 재요청을 막으며 주는 regenerableAt과 같은 규칙이다. */
export function nextSeoulMidnight(date: Date): string {
  const seoulDayStart = Math.floor((date.getTime() + SEOUL_OFFSET_MS) / DAY_MS) * DAY_MS;
  return new Date(seoulDayStart + DAY_MS - SEOUL_OFFSET_MS).toISOString().replace('.000Z', 'Z');
}

/** 오늘(한국 시간, 접수일) 만든 기록이 있으면 같은 기간에는 오늘 더 만들 수 없다. 서버의 canCreateToday 규칙이다(ROC-222). */
export function hasRecordOfToday(items: readonly InsightHistoryItem[], now: Date): boolean {
  const today = toSeoulDate(now.toISOString());
  return items.some((item) => toSeoulDate(item.generatedAt) === today);
}

/**
 * 가짜 서버의 생성 기록(ROC-222). 접수(같은 날 결과 재사용)·목록(canCreateToday·regenerableAt)·상세가 같은 기록을 본다.
 * 첫 상품 전체 기간에만 처음부터 기록(items)이 있고, 그 밖의 조합은 접수가 완료될 때 기록이 생긴다.
 * now는 "오늘"의 기준이다. 서버처럼 브라우저가 아니라 이 시계로 정한다.
 */
export function createMockInsightRecords({
  items = MOCK_INSIGHT_HISTORY,
  now = () => new Date(),
}: { items?: readonly InsightHistoryItem[]; now?: () => Date } = {}) {
  const added = new Map<string, InsightHistoryItem[]>();
  const results = new Map<string, InsightResult>();
  const seeded = (productId: string, period: DashboardPeriod) =>
    productId === MOCK_COMPANY_PRODUCTS[0].id && period.id === DEFAULT_PERIOD_ID;
  const byNewest = (a: InsightHistoryItem, b: InsightHistoryItem) =>
    Date.parse(b.generatedAt) - Date.parse(a.generatedAt);

  return {
    now,
    /** 상품·기간의 기록(최신순) */
    list(productId: string, period: DashboardPeriod): InsightHistoryItem[] {
      const own = added.get(jobKey(productId, period)) ?? [];
      return [...own, ...(seeded(productId, period) ? items : [])].sort(byNewest);
    },
    /** 오늘 만든 기록(접수일이 오늘인 것 중 하나) */
    todayOf(productId: string, period: DashboardPeriod): InsightHistoryItem | undefined {
      const today = toSeoulDate(now().toISOString());
      return this.list(productId, period).find((item) => toSeoulDate(item.generatedAt) === today);
    },
    /** 완료한 결과를 저장한다(실패한 작업은 저장하지 않는다). */
    save(
      productId: string,
      period: DashboardPeriod,
      item: InsightHistoryItem,
      result: InsightResult,
    ) {
      const key = jobKey(productId, period);
      added.set(key, [item, ...(added.get(key) ?? [])]);
      results.set(item.id, result);
    },
    /** 저장된 결과. 처음부터 있는 기록은 목 상세(mockHistoryResult)다. */
    resultOf(insightId: string): InsightResult | undefined {
      const stored = results.get(insightId);
      if (stored) return stored;
      const item = items.find((record) => record.id === insightId);
      return item && mockHistoryResult(item);
    },
  };
}

export type MockInsightRecords = ReturnType<typeof createMockInsightRecords>;

/**
 * 목 생성 기록 API(ROC-229). API를 부르지 않는다. 같은 모양(InsightHistoryApi)의 실제 API는 api/insights.ts다.
 * 서버처럼 오늘(records.now 기준 한국 시간) 만든 기록이 있으면 canCreateToday가 false이고 regenerableAt은 다음 자정이다(ROC-222).
 */
export function createMockInsightHistoryApi({
  records = createMockInsightRecords(),
}: { records?: MockInsightRecords } = {}): InsightHistoryApi {
  return {
    list: async ({ productId, period }) => {
      const today = records.todayOf(productId, period);
      return {
        items: records.list(productId, period),
        canCreateToday: !today,
        ...(today && { regenerableAt: nextSeoulMidnight(records.now()) }),
      };
    },
    get: async ({ insightId }) => {
      const result = records.resultOf(insightId);
      if (!result) {
        throw new ApiError({ status: 404, code: 'NOT_FOUND', message: '기록을 찾을 수 없습니다.' });
      }
      return result;
    },
  };
}

/**
 * 작업 조회 실패의 일반 코드(backend ROC-213). 표본 부족(NO_DATA)이 아닌 실패는 모두 이 코드이고,
 * message는 서버가 정한 고정 문장이다. 화면은 이 문장도 코드도 보이지 않고 자체 안내를 쓴다(ROC-220).
 */
export const MOCK_INSIGHT_FAILED: AiError = {
  code: 'INSIGHT_FAILED',
  message: '인사이트를 만들지 못했습니다. 잠시 후 다시 시도해 주세요.',
  details: { traceId: MOCK_RUNNING_TRACE_ID, attempts: 3 },
};

/** (이전 코드) 검사 3번 모두 실패(BE-API §11 FAILED 예) */
export const MOCK_VALIDATION_FAILED: AiError = {
  code: 'INSIGHT_VALIDATION_FAILED',
  message: '3번 시도 모두 검사를 통과하지 못했습니다.',
  details: { traceId: MOCK_RUNNING_TRACE_ID, attempts: 3 },
};

/** LLM 오류로 3번 모두 실패(api-convention 공통 오류 예) */
export const MOCK_AI_UNAVAILABLE: AiError = {
  code: 'AI_UNAVAILABLE',
  message: 'LLM 응답 오류로 3번 시도 모두 실패했습니다.',
  requestId: 'req_7f3c21',
  details: { traceId: MOCK_RUNNING_TRACE_ID, attempts: 3 },
};

/** 월 AI 예산 상한(접수 응답 503). 문구는 명세에 없어 목에서 정했다(서버 문구 자리). */
export const MOCK_BUDGET_EXCEEDED: AiError = {
  code: 'AI_BUDGET_EXCEEDED',
  message: '이번 달 AI 사용 한도에 도달했어요.',
  requestId: 'req_7f3c22',
};

/** 반응 없음(접수 응답 422). 화면 문구는 코드로 정해 이 message는 쓰지 않는다. */
export const MOCK_NO_DATA: AiError = {
  code: 'NO_DATA',
  message: '수집된 반응이 없어 인사이트를 만들 수 없습니다.',
  requestId: 'req_7f3c23',
};

/**
 * 소표본(고유 조회자 30명 미만) 기간의 목 리포트. 문장 구성은 Figma 382:4168을 따르고, 숫자는 그 기간 목 지표에서 가져온다.
 * AIR-008·009를 지킨다: 금지 표현이 없고, 고객군 결론·핵심 타깃·가격 방향을 정하지 않으며 참고용임을 밝힌다.
 * 가격 위치는 카테고리 중앙값 기준이고 가격은 모두 100g(ml)당이다(ADR-035, 공통 ADR-041 제안, pricePosition.unitPrice·medianPrice·p25Price·p75Price).
 * 소표본 리포트 생성 허용은 ADR-039(제안)를 따른다.
 */
export function mockSmallSampleInsightResult(
  metrics: ProductMetrics,
  traceId: string,
): InsightResult {
  const { core, conversionRate, range, proposed = {} } = metrics;
  const viewers = formatCount(core.uniqueViewers);
  const buyers = formatCount(core.uniqueBuyers);
  const span = formatReportSpan(range);
  const interval = proposed.conversionInterval;
  const intervalText = interval && `${formatRate(interval.lower)}~${formatRate(interval.upper)}`;
  const rateText = intervalText
    ? `${formatRate(conversionRate)}(95% 구간 ${intervalText})`
    : formatRate(conversionRate);
  const baseline = proposed.categoryBaseline;
  const baselineText =
    baseline?.conversionRate != null
      ? `${baseline.categoryName} 기존 상품 평균 ${formatRate(baseline.conversionRate)}와`
      : '기존 상품 평균과';
  const price = proposed.pricePosition;
  const impression = proposed.impression;
  const collectionDay = collectionDays(metrics.collection.listedAt, range.to);

  const evidence: InsightEvidence[] = [
    { metric: '고유 조회자 수', value: core.uniqueViewers, unit: 'count' },
    { metric: '고유 구매자 수', value: core.uniqueBuyers, unit: 'count' },
    { metric: '가상 구매 전환율', value: conversionRate ?? 0, unit: 'rate' },
  ];
  if (baseline?.ratio != null) {
    evidence.push({
      metric: '기존 상품 대비 상대 반응',
      value: baseline.ratio,
      unit: 'times',
    });
  }
  if (impression?.viewRate != null) {
    evidence.push({ metric: '노출 대비 조회율', value: impression.viewRate, unit: 'rate' });
  }

  return {
    traceId,
    attempts: 1,
    insight: {
      conclusion: `표본이 적어 출시 여부나 핵심 타깃을 판단하기 어렵습니다. ${span} 동안 고유 조회자 ${viewers}이 모였고, 수치는 참고로만 보고 조회자가 ${SMALL_SAMPLE_MIN_VIEWERS}명 이상 모인 뒤 다시 확인하는 것을 권합니다.`,
      summary: `${span} 동안 조회자 ${viewers} 중 ${buyers}이 가상 구매해 전환율은 ${rateText}입니다. 구간이 넓어 ${baselineText} 비교한 높음/낮음 판정은 하지 않았습니다.`,
      evidence,
      target: `표본이 적어 고객군별 결론을 내리지 않았습니다. 연령대×성별 모든 칸의 조회자가 ${SMALL_SAMPLE_MIN_VIEWERS}명 미만이라, 어느 고객군이 핵심 타깃인지 판단하기 어렵습니다.`,
      improve: [
        price && priceSentence(price, baseline?.categoryName),
        // 소표본이면 서버가 카테고리 대비 반응을 판정하지 않아 가격 방향도 판정하지 않는다(backend JudgementLabels.priceBasis).
        '카테고리 대비 반응을 판정하지 않아 가격 방향은 판단하지 않았습니다.',
      ]
        .filter(Boolean)
        .join(' '),
      limit: `고른 기간의 고유 조회자는 ${viewers}으로 ${SMALL_SAMPLE_MIN_VIEWERS}명 미만입니다.${intervalText ? ` 전환율 구간(${intervalText})이 넓어` : ''} 지금 수치로는 수요를 판단하기 어렵습니다.`,
      risk:
        collectionDay <= EARLY_COLLECTION_MAX_DAYS
          ? `가상 구매는 실제 결제와 다를 수 있습니다. 수집 ${collectionDay}일째라 진열 초기 조회자의 반응이 크게 반영되었을 수 있습니다.`
          : '가상 구매는 실제 결제와 다를 수 있습니다. 표본이 적어 몇 명의 행동만으로도 전환율이 크게 달라질 수 있습니다.',
      next: [
        `고유 조회자가 ${SMALL_SAMPLE_MIN_VIEWERS}명 이상 모일 때까지 수집을 이어 간 뒤 리포트 다시 만들기`,
        ...(impression?.viewRate != null
          ? [
              `노출 대비 조회율이 ${formatRate(impression.viewRate)}에 그친 원인(상품명·대표 이미지) 점검`,
            ]
          : []),
        '조회자 100명 이상이 모이면 고객군별 반응 다시 확인',
      ],
    },
    checks: {
      schema: 'pass',
      numbers: 'pass',
      bannedPhrases: 'pass',
      smallSample: 'pass',
      judgement: 'pass',
    },
    generatedAt: '2026-10-26T00:12:00Z',
  };
}

/**
 * 위험 요인에서 "진열 초기" 표현을 쓰는 수집 일수 상한. Figma 382:4168 예시(수집 6일째)에 맞춰 첫 1주(7일째)까지로 정했다.
 */
const EARLY_COLLECTION_MAX_DAYS = 7;

/**
 * "테스트 상품 100g당 가격 942원은 비빔면 100g당 중앙값 870원보다 8.3% 높고 25~75% 구간 안에 있습니다."(Figma 382:4230)
 * 기준은 카테고리 중앙값(medianPrice)과 25%·75% 값(p25Price·p75Price)이고 모두 100g(ml)당 원이다(ADR-035, 공통 ADR-041 제안).
 * 비교하는 값은 서버가 환산한 테스트 상품의 100g(ml)당 가격(unitPrice)이다. 전체 가격을 중앙값과 비교하지 않는다.
 * 증감은 "높고·낮고·같고"가 방향을 말하므로 부호 없는 비율(formatRate)로 쓴다. 단위(amountUnit)가 없으면 "100g당"을 붙이지 않는다.
 */
function priceSentence(
  price: NonNullable<ProposedDashboardMetrics['pricePosition']>,
  categoryName: string | undefined,
): string {
  const per = price.amountUnit ? `100${price.amountUnit}당 ` : '';
  const median = `${categoryName ? `${categoryName} ` : ''}${per}중앙값 ${formatPrice(price.medianPrice)}`;
  const comparison =
    price.diffRate === 0
      ? `${median}과 같고`
      : `${median}보다 ${formatRate(Math.abs(price.diffRate))} ${price.diffRate > 0 ? '높고' : '낮고'}`;
  const isInRange = price.unitPrice >= price.p25Price && price.unitPrice <= price.p75Price;
  return `테스트 상품 ${per || '단위 '}가격 ${formatPrice(price.unitPrice)}은 ${comparison} 25~75% 구간 ${isInRange ? '안' : '밖'}에 있습니다.`;
}

/** 목 작업 하나. 조회할 때마다 polls가 늘고, 정해진 횟수가 지나면 끝난다. */
interface MockJobRecord {
  productId: string;
  period: DashboardPeriod;
  traceId: string;
  polls: number;
  /** 같은 날 결과를 다시 쓴 접수(202 COMPLETED)면 그 기록. 조회하면 RUNNING 없이 바로 이 기록의 결과로 끝난다. */
  reused?: InsightHistoryItem;
  /** 끝난 응답. 한 번 끝나면 같은 응답을 다시 준다(기록도 한 번만 저장한다). */
  finished?: InsightJob;
}

/** RUNNING으로 보이는 조회 횟수. 2초 간격이면 접수 후 약 6초 만에 끝난다(Figma "보통 30초 안에"보다 짧게). */
const MOCK_RUNNING_POLLS = 2;

/** 실행 ID 모양(Figma "run-q8w2e5r1t9")을 흉내 낸다. 작업마다 다르고, 한 작업 안에서는 같다. */
function mockTraceId(jobId: string): string {
  return `run-${jobId.replace(/-/g, '').slice(0, 10)}`;
}

/**
 * 끝난 작업 응답. 리포트 본문(고유 조회자 214명·3주)은 첫 상품 전체 기간의 숫자라 그 조합에서만 완료로 낸다.
 * 고른 기간이 소표본(고유 조회자 30명 미만)이면 그 기간 숫자로 쓴 참고용 리포트로 완료한다(생성은 막지 않음, ADR-039 제안).
 * 첫 상품의 다른 기간·두 번째 상품은 검사 실패, 그 밖은 LLM 오류로 실패한다(상태별 화면을 모두 보려는 것).
 */
function finishedJob(
  jobId: string,
  record: MockJobRecord,
  metricsOf: MockMetricsOf,
  now: Date,
): InsightJob {
  const [first, second] = MOCK_COMPANY_PRODUCTS;
  const { traceId } = record;
  const metrics = metricsOf(record.productId, record.period, 'week');
  if (metrics && isSmallSample(metrics.core)) {
    return {
      jobId,
      type: 'insight',
      status: 'COMPLETED',
      traceId,
      result: {
        ...mockSmallSampleInsightResult(metrics, traceId),
        generatedAt: now.toISOString(),
      },
    };
  }
  if (record.productId === first.id && record.period.id === DEFAULT_PERIOD_ID) {
    return {
      jobId,
      type: 'insight',
      status: 'COMPLETED',
      traceId,
      // 새로 만든 결과는 지금 시각에 생성된 것으로 둔다(생성 기록 맨 앞에 들어가 오늘 기록이 된다).
      result: { ...MOCK_INSIGHT_RESULT, traceId, generatedAt: now.toISOString() },
    };
  }
  const base =
    record.productId === second.id || record.productId === first.id
      ? MOCK_VALIDATION_FAILED
      : MOCK_AI_UNAVAILABLE;
  const error: AiError = { ...base, details: { ...base.details, traceId } };
  return { jobId, type: 'insight', status: 'FAILED', traceId, error };
}

/** 목 지표 조회(기본 mockProductMetrics). 테스트가 고유 조회자 0명 같은 응답을 넣을 때 바꾼다. */
type MockMetricsOf = (
  productId: string,
  period: DashboardPeriod,
  unit: TrendUnit,
) => ProductMetrics | undefined;

/**
 * 목 인사이트 API(202 + jobId → 작업 조회). API를 부르지 않는다. 실제 API는 api/insights.ts다.
 * 접수 직후 조회는 RUNNING을 두 번 돌려주고 세 번째에 COMPLETED·FAILED를 돌려준다.
 * 고른 기간의 core가 모두 0이면(고유 조회자 0명) 소표본이 아니라 데이터 없음이라 접수에서 NO_DATA(422)로 거절한다.
 * 서버처럼(ROC-222) 오늘(records.now 기준 한국 시간) 같은 상품·기간으로 만든 결과가 있으면 새로 만들지 않고
 * 202 `COMPLETED` + regenerableAt으로 그 결과를 다시 쓴다(오류가 아니다). 이때는 첫 조회에서 바로 결과를 준다.
 * 완료한 결과는 records에 저장해 생성 기록 목(createMockInsightHistoryApi)이 같은 기록을 본다. 실패한 작업은 저장하지 않는다.
 */
export function createMockInsightApi({
  metricsOf = mockProductMetrics,
  records = createMockInsightRecords(),
}: { metricsOf?: MockMetricsOf; records?: MockInsightRecords } = {}): InsightJobApi {
  const jobs = new Map<string, MockJobRecord>();
  return {
    submit: async ({ productId, period }) => {
      const metrics = metricsOf(productId, period, 'week');
      if (metrics && !hasCollectedData(metrics.core)) {
        throw new ApiError({
          status: 422,
          code: MOCK_NO_DATA.code,
          message: MOCK_NO_DATA.message,
          requestId: MOCK_NO_DATA.requestId,
        });
      }
      const jobId = createUuidV4();
      const statusUrl = `/api/v1/ai-jobs/${jobId}`;
      const reused = records.todayOf(productId, period);
      const traceId = reused?.traceId ?? mockTraceId(jobId);
      jobs.set(jobId, { productId, period, traceId, polls: 0, ...(reused && { reused }) });
      if (reused) {
        return {
          jobId,
          type: 'insight',
          status: 'COMPLETED',
          statusUrl,
          regenerableAt: nextSeoulMidnight(records.now()),
        };
      }
      return { jobId, type: 'insight', status: 'CREATED', statusUrl };
    },
    getJob: async (jobId) => {
      const record = jobs.get(jobId);
      if (!record) {
        throw new ApiError({ status: 404, code: 'NOT_FOUND', message: '작업을 찾을 수 없습니다.' });
      }
      if (record.finished) return record.finished;
      const { reused } = record;
      if (reused) {
        const result = records.resultOf(reused.id);
        if (!result) {
          throw new ApiError({
            status: 404,
            code: 'NOT_FOUND',
            message: '기록을 찾을 수 없습니다.',
          });
        }
        record.finished = {
          jobId,
          type: 'insight',
          status: 'COMPLETED',
          traceId: reused.traceId,
          result,
          generatedAt: reused.generatedAt,
          regenerableAt: nextSeoulMidnight(records.now()),
          insightId: reused.id,
        };
        return record.finished;
      }
      record.polls += 1;
      if (record.polls <= MOCK_RUNNING_POLLS) {
        return { jobId, type: 'insight', status: 'RUNNING', traceId: record.traceId };
      }
      const now = records.now();
      const job = finishedJob(jobId, record, metricsOf, now);
      if (job.status === 'COMPLETED' && job.result) {
        // 서버처럼 완료를 처음 본 시각에 기록을 저장하고, 기록 id·생성 시각·다음에 만들 수 있는 시각을 최상위에 준다.
        const item: InsightHistoryItem = {
          id: createUuidV4(),
          generatedAt: now.toISOString(),
          traceId: record.traceId,
        };
        records.save(record.productId, record.period, item, job.result);
        record.finished = {
          ...job,
          generatedAt: item.generatedAt,
          regenerableAt: nextSeoulMidnight(now),
          insightId: item.id,
        };
      } else {
        record.finished = job;
      }
      return record.finished;
    },
  };
}
