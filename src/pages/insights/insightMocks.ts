import { ApiError } from '../../api/apiError';
import { createUuidV4 } from '../../utils/uuid';
import { formatPrice } from '../../components/shop/formatPrice';
import { formatCount, formatRate, formatSignedPercent } from '../dashboard/dashboardFormat';
import { SMALL_SAMPLE_MIN_VIEWERS } from '../dashboard/dashboardGroups';
import { MOCK_COMPANY_PRODUCTS, mockProductMetrics } from '../dashboard/dashboardMocks';
import { DEFAULT_PERIOD_ID, toSeoulDate } from '../dashboard/dashboardPeriods';
import type {
  DashboardPeriod,
  ProductMetrics,
  ProposedDashboardMetrics,
  TrendUnit,
} from '../dashboard/dashboardTypes';
import { formatReportSpan, hasCollectedDataCore, isSmallSampleCore } from './insightFormat';
import type { AiError, InsightEvidence, InsightJob, InsightResult } from './insightTypes';
import type { InsightJobApi } from './useInsightJob';

/*
 * ROC-61 목데이터. API를 부르지 않고 작업 상태만 흉내 낸다. 인사이트 연동(ROC-62) 때 지운다.
 * 완료 리포트 문장·숫자는 Figma 119:2382(첫 상품 전체 기간) 그대로다.
 * 문장은 AIR-008을 지킨다: 적정가 확정·구매력 단정·출시 성공 보장 표현이 없고, 소표본 고객군으로 결론 내리지 않는다.
 */

export const MOCK_RUNNING_TRACE_ID = 'run-a7k3m9x2p4';

export const MOCK_INSIGHT_RESULT: InsightResult = {
  traceId: 'run-q8w2e5r1t9',
  attempts: 2,
  insight: {
    conclusion:
      '출시 검토를 이어 갈 근거는 있습니다. 다만 반응이 매주 줄고 있어, 신상 효과인지 지속 수요인지 3주 더 확인한 뒤 판단하는 것을 권합니다. 타깃은 20대 여성에서 먼저 검증하고, 가격은 지금 단계에서 바꿀 근거가 없습니다.',
    summary:
      '3주 동안 조회자 214명 중 71명이 가상 구매해 전환율은 33.2%(95% 구간 27.2%~39.7%)입니다. 구간 하한도 비빔면 기존 상품 평균 22.0%보다 높아 ‘높음’으로 판정했고, 표본은 판정 가능 단계입니다.',
    evidence: [
      { metric: '고유 조회자 수', value: 214, unit: 'count' },
      { metric: '고유 구매자 수', value: 71, unit: 'count' },
      { metric: '가상 구매 전환율', value: 0.332, unit: 'rate' },
      { metric: '기존 상품 대비 상대 반응 (배)', value: 1.51, unit: 'times' },
      { metric: '다른 테스트 상품 평균 전환율', value: 0.239, unit: 'rate' },
      { metric: '20대 여성 가상 구매 전환율', value: 0.542, unit: 'rate' },
      { metric: '노출 대비 조회율', value: 0.274, unit: 'rate' },
      { metric: '가격 평가 ‘비싸다’ 비율 (응답 52명)', value: 0.288, unit: 'rate' },
    ],
    target:
      '20대 여성이 핵심 타깃 후보입니다. 조회자 48명 중 54.2%가 구매해 전체의 1.63배이고, 구간 하한 40.3%도 전체 전환율보다 높습니다. 20대 전체(45.1%)도 후보이며, 20대 남성(32.4%)은 전체와 비슷합니다.',
    improve:
      '테스트 가격 4,900원은 비빔면 중앙값 4,480원보다 +9.4% 높지만 25~75% 구간 안에 있고 반응도 높습니다. 가격 평가 응답 52명 중 ‘비싸다’는 28.8%로 같은 카테고리 테스트 상품 평균(31.4%)과 비슷합니다. 지금 가격이 선택을 막는다는 신호는 없으므로 가격 조정보다 반응의 지속성 확인이 먼저입니다.',
    limit:
      '연령대×성별 10칸 중 조회자 30명 이상은 3칸뿐입니다. 10대·50대+는 소표본이라 결론에 쓰지 않았습니다. 30대 남성(28명)과 40대는 아직 판정할 수 없습니다.',
    risk: '가상 구매는 실제 결제와 다를 수 있습니다. 주별 전환율이 32.3% → 27.9% → 22.9%로 매주 낮아졌고, 3주차는 기존 상품 평균(22.0%)과 비슷합니다. 구간이 겹쳐 ‘하락’으로 판정하지는 않았지만 신상 효과가 빠지는 중일 수 있습니다.',
    next: [
      '3주 더 수집해 주별 전환율이 기존 평균 아래로 내려가는지 확인',
      '30·40대 남성 조회자를 각 30명 이상 확보해 타깃 범위 재판정',
      '노출 대비 조회율이 27.4%에 그친 원인(상품명·대표 이미지) 점검',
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

/** 검사 3번 모두 실패(BE-API §11 FAILED 예) */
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
 * 가격 위치는 중앙값 기준이다(ADR-035). 값은 pricePosition.averagePrice·refLowPrice·refHighPrice를
 * 카테고리 중앙값·25%·75% 값으로 해석하고, 필드 이름 변경은 ROC-179에서 한다.
 * 소표본 리포트 생성 허용은 ADR-039(제안)를 따른다.
 * @param testPrice 상품의 테스트 가격(원). 지표 응답에 없어 상품 목록 값을 넘긴다. 모르면 가격 위치를 판단하지 않는다.
 */
export function mockSmallSampleInsightResult(
  metrics: ProductMetrics,
  traceId: string,
  testPrice: number | undefined,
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
  const baselineText = baseline
    ? `${baseline.categoryName} 기존 상품 평균 ${formatRate(baseline.conversionRate)}와`
    : '기존 상품 평균과';
  const price = proposed.pricePosition;
  const impression = proposed.impression;
  const collectionDay = daysFromListed(metrics.collection.listedAt, range.to);

  const evidence: InsightEvidence[] = [
    { metric: '고유 조회자 수', value: core.uniqueViewers, unit: 'count' },
    { metric: '고유 구매자 수', value: core.uniqueBuyers, unit: 'count' },
    { metric: '가상 구매 전환율', value: conversionRate ?? 0, unit: 'rate' },
  ];
  if (baseline) {
    evidence.push({
      metric: '기존 상품 대비 상대 반응 (배)',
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
        price &&
          (testPrice === undefined
            ? '테스트 가격 정보가 없어 가격 위치를 판단하지 않았습니다.'
            : priceSentence(testPrice, price, baseline?.categoryName)),
        '가격 평가 응답이 적어 가격 방향은 판단하지 않았습니다.',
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

/** 진열한 날(Asia/Seoul)을 1일째로 센 수집 일수. ROC-57의 collectionDays와 같은 규칙(병합 후 합친다). */
function daysFromListed(listedAt: string, date: string): number {
  const listed = Date.parse(`${toSeoulDate(listedAt)}T00:00:00Z`);
  return Math.round((Date.parse(`${date}T00:00:00Z`) - listed) / (24 * 60 * 60 * 1000)) + 1;
}

/**
 * "테스트 가격 4,900원은 비빔면 중앙값 4,480원보다 +9.4% 높고 25~75% 구간 안에 있습니다."(Figma 382:4230)
 * ADR-035: averagePrice는 카테고리 중앙값, refLowPrice·refHighPrice는 25%·75% 값으로 해석한다(필드 이름 변경은 ROC-179).
 */
function priceSentence(
  testPrice: number,
  price: NonNullable<ProposedDashboardMetrics['pricePosition']>,
  categoryName: string | undefined,
): string {
  const direction = price.diffRate > 0 ? '높고' : price.diffRate < 0 ? '낮고' : '같고';
  const isInRange = testPrice >= price.refLowPrice && testPrice <= price.refHighPrice;
  const median = `${categoryName ? `${categoryName} ` : ''}중앙값 ${formatPrice(price.averagePrice)}`;
  return `테스트 가격 ${formatPrice(testPrice)}은 ${median}보다 ${formatSignedPercent(price.diffRate)} ${direction} 25~75% 구간 ${isInRange ? '안' : '밖'}에 있습니다.`;
}

/** 목 작업 하나. 조회할 때마다 polls가 늘고, 정해진 횟수가 지나면 끝난다. */
interface MockJobRecord {
  productId: string;
  period: DashboardPeriod;
  traceId: string;
  polls: number;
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
function finishedJob(jobId: string, record: MockJobRecord, metricsOf: MockMetricsOf): InsightJob {
  const [first, second] = MOCK_COMPANY_PRODUCTS;
  const { traceId } = record;
  const metrics = metricsOf(record.productId, record.period, 'week');
  if (metrics && isSmallSampleCore(metrics.core)) {
    // 상품을 못 찾으면 가격을 지어내지 않는다(문장에서 가격 위치를 판단하지 않았다고 쓴다).
    const testPrice = MOCK_COMPANY_PRODUCTS.find((item) => item.id === record.productId)?.price;
    return {
      jobId,
      type: 'insight',
      status: 'COMPLETED',
      traceId,
      result: mockSmallSampleInsightResult(metrics, traceId, testPrice),
    };
  }
  if (record.productId === first.id && record.period.id === DEFAULT_PERIOD_ID) {
    return {
      jobId,
      type: 'insight',
      status: 'COMPLETED',
      traceId,
      result: { ...MOCK_INSIGHT_RESULT, traceId },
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
 * 목 인사이트 API(202 + jobId → 작업 조회). API를 부르지 않는다. 연동(ROC-62) 때 실제 API 함수로 바꾼다.
 * 접수 직후 조회는 RUNNING을 두 번 돌려주고 세 번째에 COMPLETED·FAILED를 돌려준다.
 * 고른 기간의 core가 모두 0이면(고유 조회자 0명) 소표본이 아니라 데이터 없음이라 접수에서 NO_DATA(422)로 거절한다.
 */
export function createMockInsightApi({
  metricsOf = mockProductMetrics,
}: { metricsOf?: MockMetricsOf } = {}): InsightJobApi {
  const jobs = new Map<string, MockJobRecord>();
  return {
    submit: async ({ productId, period }) => {
      const metrics = metricsOf(productId, period, 'week');
      if (metrics && !hasCollectedDataCore(metrics.core)) {
        throw new ApiError({
          status: 422,
          code: MOCK_NO_DATA.code,
          message: MOCK_NO_DATA.message,
          requestId: MOCK_NO_DATA.requestId,
        });
      }
      const jobId = createUuidV4();
      jobs.set(jobId, { productId, period, traceId: mockTraceId(jobId), polls: 0 });
      return { jobId, type: 'insight', status: 'CREATED', statusUrl: `/api/v1/ai-jobs/${jobId}` };
    },
    getJob: async (jobId) => {
      const record = jobs.get(jobId);
      if (!record) {
        throw new ApiError({ status: 404, code: 'NOT_FOUND', message: '작업을 찾을 수 없습니다.' });
      }
      record.polls += 1;
      if (record.polls <= MOCK_RUNNING_POLLS) {
        return { jobId, type: 'insight', status: 'RUNNING', traceId: record.traceId };
      }
      return finishedJob(jobId, record, metricsOf);
    },
  };
}
