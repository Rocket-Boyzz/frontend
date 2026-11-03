import { createUuidV4 } from '../../utils/uuid';
import type {
  AiJobAccepted,
  AnalysisAgentStatuses,
  IdeaAnalysisJob,
  IdeaAnalysisResult,
  KeywordTrend,
  TrendPeriod,
} from './ideaAnalysisTypes';

/*
 * ROC-41 목데이터. API를 부르지 않고 화면만 그리기 위한 값이며, ROC-42에서 실제 호출로 바꾸고 이 파일을 지운다.
 * 모양은 백엔드 API 명세서 §6(초안) 1차 분석 결과와 같고, 숫자·이름은 Figma SCR-018(172:3147·172:3362) 예시 값이다.
 * 주별 비율은 Figma 막대 높이(64px 칸)에서 거꾸로 계산한 값이라 최댓값이 100이 아니다.
 */

const MOCK_TREND_PERIOD: TrendPeriod = {
  startDate: '2026-08-24',
  endDate: '2026-10-18',
  timeUnit: 'week',
};
const MOCK_TREND_SOURCE = '네이버 쇼핑인사이트';
const MOCK_WEEK_STARTS = [
  '2026-08-24',
  '2026-08-31',
  '2026-09-07',
  '2026-09-14',
  '2026-09-21',
  '2026-09-28',
  '2026-10-05',
  '2026-10-12',
] as const;

function weekly(ratios: readonly number[]) {
  return MOCK_WEEK_STARTS.map((period, index) => ({ period, ratio: ratios[index] }));
}

function groups(entries: ReadonlyArray<readonly [string, number]>) {
  return entries.map(([group, ratio]) => ({ group, ratio }));
}

/** 연령 구간은 Figma 표기(10대~50대+)를 따른다. 실제 값은 네이버 지표 구간을 그대로 받는다. */
export const MOCK_IDEA_TRENDS: KeywordTrend[] = [
  {
    keyword: '닭가슴살',
    status: 'ok',
    period: MOCK_TREND_PERIOD,
    source: MOCK_TREND_SOURCE,
    weekly: weekly([63, 70, 66, 73, 80, 77, 84, 91]),
    gender: groups([
      ['여', 64],
      ['남', 36],
    ]),
    age: groups([
      ['10대', 12],
      ['20대', 48],
      ['30대', 72],
      ['40대', 55],
      ['50대+', 30],
    ]),
  },
  {
    keyword: '컵밥',
    status: 'ok',
    period: MOCK_TREND_PERIOD,
    source: MOCK_TREND_SOURCE,
    weekly: weekly([55, 52, 59, 58, 63, 61, 66, 70]),
    gender: groups([
      ['여', 52],
      ['남', 48],
    ]),
    age: groups([
      ['10대', 30],
      ['20대', 66],
      ['30대', 58],
      ['40대', 41],
      ['50대+', 22],
    ]),
  },
];

/** 기본 결과(Figma 172:3147). 가격은 평균 기준(ADR 2026-11-02 상품 정보 목데이터)으로 표시한다. */
export const MOCK_IDEA_ANALYSIS_RESULT: IdeaAnalysisResult = {
  oneLiner: '매콤 닭가슴살 컵밥',
  traceId: 'run-a1b2c3',
  category: { id: 121, path: ['가공식품', '간편조리식품', '컵밥'], naverCategoryCode: '50000xxx' },
  keywords: ['닭가슴살', '컵밥'],
  priceStats: {
    status: 'ok',
    sampleCount: 12,
    avgPrice: 4200,
    refLowPrice: 2500,
    refHighPrice: 6900,
    computedAt: '2026-10-27T00:00:00Z',
  },
  trends: MOCK_IDEA_TRENDS,
};

/** 일부 결과 없음(Figma 172:3362): 가격 표본 부족 + '닭가슴살' 조회 실패. */
export const MOCK_IDEA_ANALYSIS_PARTIAL: IdeaAnalysisResult = {
  ...MOCK_IDEA_ANALYSIS_RESULT,
  priceStats: {
    status: 'insufficient',
    sampleCount: 3,
    avgPrice: null,
    refLowPrice: null,
    refHighPrice: null,
    computedAt: '2026-10-27T00:00:00Z',
  },
  trends: [
    {
      keyword: '닭가슴살',
      status: 'failed',
      errorCode: 'NAVER_TIMEOUT',
      period: MOCK_TREND_PERIOD,
      source: MOCK_TREND_SOURCE,
    },
    MOCK_IDEA_TRENDS[1],
  ],
};

const MOCK_KEYWORD_RETRY_DELAY_MS = 600;

/**
 * '이 키워드 다시 조회'(Figma 172:3475) 목. 명세 초안에 키워드 하나만 다시 조회하는 API가 없어(확인 필요)
 * 목에서는 같은 키워드의 정상 결과를 돌려준다. 목에 없는 키워드면 실패한다.
 */
export function mockRetryKeywordTrend(keyword: string): Promise<KeywordTrend> {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      const trend = MOCK_IDEA_TRENDS.find((item) => item.keyword === keyword);
      if (trend) resolve(trend);
      else reject(new Error(`목 트렌드가 없습니다: ${keyword}`));
    }, MOCK_KEYWORD_RETRY_DELAY_MS);
  });
}

/** 실행 중으로 응답하는 조회 횟수. 2초 간격이면 약 8초 뒤 완료된다. */
export const MOCK_RUNNING_POLL_COUNT = 3;
const MOCK_RESPONSE_DELAY_MS = 200;
const MOCK_TRACE_ID = MOCK_IDEA_ANALYSIS_RESULT.traceId;

function delay<T>(value: T): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), MOCK_RESPONSE_DELAY_MS));
}

/**
 * POST 1차 분석 + GET /api/v1/ai-jobs/{jobId} 목. 늘 성공하고, 조회할 때마다 한 단계씩 나아간다.
 * 실패 상태(분류 불가 등)는 화면 상태 미리보기(/__dev/screens)에서 본다.
 */
export function createMockIdeaAnalysisApi() {
  const jobs = new Map<string, { oneLiner: string; pollCount: number }>();

  function submit(oneLiner: string): Promise<AiJobAccepted> {
    const jobId = createUuidV4();
    jobs.set(jobId, { oneLiner, pollCount: 0 });
    return delay({
      jobId,
      type: 'idea_analysis',
      status: 'CREATED',
      statusUrl: `/api/v1/ai-jobs/${jobId}`,
    });
  }

  function getJob(jobId: string): Promise<IdeaAnalysisJob> {
    const job = jobs.get(jobId);
    if (!job) return Promise.reject(new Error(`목 작업이 없습니다: ${jobId}`));
    job.pollCount += 1;
    if (job.pollCount <= MOCK_RUNNING_POLL_COUNT) {
      return delay({ jobId, type: 'idea_analysis', status: 'RUNNING', traceId: MOCK_TRACE_ID });
    }
    return delay({
      jobId,
      type: 'idea_analysis',
      status: 'COMPLETED',
      traceId: MOCK_TRACE_ID,
      result: { ...MOCK_IDEA_ANALYSIS_RESULT, oneLiner: job.oneLiner },
    });
  }

  return { submit, getJob };
}

const ALL_WAITING: AnalysisAgentStatuses = {
  category: 'waiting',
  price: 'waiting',
  trend: 'waiting',
};

/**
 * 실행 중 단계 표시(목). API는 작업 전체 상태 하나만 주므로, 목에서는 RUNNING 응답을 받은 횟수로 단계를 나눈다.
 * 1번째: 분류 진행 중 / 2번째: 분류 완료·가격 진행 중(Figma 171:3105) / 3번째부터: 트렌드 진행 중.
 * 실제 연동(ROC-42)에서 단계별 상태를 받지 못하면 이 함수 대신 실행 중 표시 방식을 정해야 한다.
 */
export function mockAgentStatuses(runningPollCount: number): AnalysisAgentStatuses {
  if (runningPollCount <= 0) return ALL_WAITING;
  if (runningPollCount === 1) return { ...ALL_WAITING, category: 'running' };
  if (runningPollCount === 2) return { category: 'done', price: 'running', trend: 'waiting' };
  return { category: 'done', price: 'done', trend: 'running' };
}
