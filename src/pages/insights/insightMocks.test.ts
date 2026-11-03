import { describe, expect, it } from 'vitest';
import {
  MOCK_COMPANY_PRODUCTS,
  MOCK_DASHBOARD_PERIODS,
  mockProductMetrics,
} from '../dashboard/dashboardMocks';
import { createMockInsightApi, mockSmallSampleInsightResult } from './insightMocks';

const [FIRST, SECOND, THIRD] = MOCK_COMPANY_PRODUCTS;
const [ALL, , LAST_WEEK] = MOCK_DASHBOARD_PERIODS;

/** 끝날 때까지 조회해 응답을 모두 모은다. */
async function pollAll(productId: string, period = ALL) {
  const api = createMockInsightApi();
  const accepted = await api.submit({ productId, period });
  const jobs = [];
  for (let i = 0; i < 10; i += 1) {
    const job = await api.getJob(accepted.jobId);
    jobs.push(job);
    if (job.status === 'COMPLETED' || job.status === 'FAILED') break;
  }
  return { accepted, jobs };
}

describe('ROC-61 목 인사이트 API(202 + jobId, 작업 조회)', () => {
  it('접수는 202 응답 모양이고 jobId·statusUrl을 준다', async () => {
    const { accepted } = await pollAll(FIRST.id);
    expect(accepted).toMatchObject({ type: 'insight', status: 'CREATED' });
    expect(accepted.statusUrl).toBe(`/api/v1/ai-jobs/${accepted.jobId}`);
  });

  it('첫 상품 전체 기간은 RUNNING을 거쳐 COMPLETED이고, 한 작업 안에서 실행 ID가 같다', async () => {
    const { jobs } = await pollAll(FIRST.id);
    expect(jobs.map((job) => job.status)).toEqual(['RUNNING', 'RUNNING', 'COMPLETED']);
    const traceIds = new Set(jobs.map((job) => job.traceId));
    expect(traceIds.size).toBe(1);
    expect(jobs[2].result?.traceId).toBe(jobs[0].traceId);
  });

  it('리포트 본문(214명·3주)은 첫 상품 전체 기간에만 쓰고, 다른 기간·상품은 실패 목이다', async () => {
    const otherPeriod = (await pollAll(FIRST.id, LAST_WEEK)).jobs.at(-1)!;
    expect(otherPeriod.status).toBe('FAILED');
    expect(otherPeriod.error?.details?.traceId).toBe(otherPeriod.traceId);
    expect((await pollAll(SECOND.id)).jobs.at(-1)?.error?.code).toBe('INSIGHT_VALIDATION_FAILED');
  });

  it('소표본 조합(셋째 상품 최근 1주, 고유 조회자 19명)도 완료 리포트가 나오고, 숫자는 그 기간 지표와 같고 고객군 결론이 없다', async () => {
    const { jobs } = await pollAll(THIRD.id, LAST_WEEK);
    const done = jobs.at(-1)!;
    expect(done.status).toBe('COMPLETED');
    expect(done.result?.traceId).toBe(done.traceId);
    const { core } = mockProductMetrics(THIRD.id, LAST_WEEK, 'week')!;
    expect(core.uniqueViewers).toBeLessThan(30);
    const insight = done.result!.insight;
    expect(insight.evidence.slice(0, 3)).toEqual([
      { metric: '고유 조회자 수', value: core.uniqueViewers, unit: 'count' },
      { metric: '고유 구매자 수', value: core.uniqueBuyers, unit: 'count' },
      { metric: '가상 구매 전환율', value: expect.any(Number), unit: 'rate' },
    ]);
    // Figma 382:4168 문장 구성
    expect(insight.target).toBe(
      '표본이 적어 고객군별 결론을 내리지 않았습니다. 연령대×성별 모든 칸의 조회자가 30명 미만이라, 어느 고객군이 핵심 타깃인지 판단하기 어렵습니다.',
    );
    expect(insight.conclusion).toMatch(
      /^표본이 적어 출시 여부나 핵심 타깃을 판단하기 어렵습니다\./,
    );
    expect(insight.next[0]).toBe(
      '고유 조회자가 30명 이상 모일 때까지 수집을 이어 간 뒤 리포트 다시 만들기',
    );
    expect(done.result!.checks.judgement).toBe('pass');
    expect(insight.conclusion).toContain(`${core.uniqueViewers}명`);
    // AIR-008: 금지 표현을 쓰지 않는다
    const text = JSON.stringify(insight);
    for (const banned of ['성공을 보장', '적정가', '구매력']) expect(text).not.toContain(banned);
  });

  it('작업마다 실행 ID가 다르다', async () => {
    const a = (await pollAll(FIRST.id)).jobs[0].traceId;
    const b = (await pollAll(FIRST.id)).jobs[0].traceId;
    expect(a).not.toBe(b);
  });
});

describe('ROC-61 소표본 조합의 서버 판정 카드(Figma 382:3912)', () => {
  it('5장 모두 "판정 보류"이고 근거는 그 기간 숫자로 쓴다', () => {
    const metrics = mockProductMetrics(THIRD.id, LAST_WEEK, 'week')!;
    const cards = metrics.proposed?.judgements ?? [];
    expect(cards.map((card) => card.label)).toEqual([
      '표본 충분도',
      '카테고리 대비 반응',
      '기간 추이',
      '핵심 타깃',
      '가격 검토 방향',
    ]);
    for (const card of cards) {
      expect(card.judgement).toEqual({ tone: 'negative', label: '판정 보류' });
    }
    const n = metrics.core.uniqueViewers;
    expect(cards[0].basis).toBe(`고유 조회자 ${n}명 (30명 미만)`);
    expect(cards[1].basis).toMatch(/^전환율 \d+\.\d% \(95% 구간 \d+\.\d%~\d+\.\d%\) · 표본 부족$/);
    expect(cards[2].basis).toBe('수집 21일째 · 표본 부족');
    expect(cards[3].basis).toBe('모든 고객군 30명 미만 · 고객군별 결론 없음');
    expect(cards[4].basis).toBe('가격 평가 응답 적음');
  });
});

describe('ROC-61 고유 조회자 0명(core 모두 0)은 데이터 없음', () => {
  it('목 API는 이런 조합을 접수 단계에서 NO_DATA(422)로 거절한다', async () => {
    const metrics = mockProductMetrics(FIRST.id, ALL, 'week')!;
    const api = createMockInsightApi({
      metricsOf: () => ({
        ...metrics,
        core: { views: 0, purchases: 0, uniqueViewers: 0, uniqueBuyers: 0 },
        conversionRate: null,
      }),
    });
    await expect(api.submit({ productId: FIRST.id, period: ALL })).rejects.toMatchObject({
      status: 422,
      code: 'NO_DATA',
    });
  });
});

describe('ROC-61 소표본 목 문장(Figma 382:4168 구성, 가격 기준은 화면 표기 "평균")', () => {
  it('가격 문장은 "테스트 가격 …은 … 평균 …보다 +X% 높고 참고 범위 … 안에 있습니다"', () => {
    const metrics = mockProductMetrics(FIRST.id, LAST_WEEK, 'week')!;
    const result = mockSmallSampleInsightResult(metrics, 'run-1', 4900);
    expect(result.insight.improve).toBe(
      '테스트 가격 4,900원은 비빔면 평균 4,480원보다 +9.4% 높고 참고 범위(3,900 ~ 5,200원) 안에 있습니다. 가격 평가 응답이 적어 가격 방향은 판단하지 않았습니다.',
    );
  });

  it('위험 요인은 "수집 N일째라 진열 초기 …" 형태다', () => {
    const metrics = mockProductMetrics(THIRD.id, LAST_WEEK, 'week')!;
    expect(mockSmallSampleInsightResult(metrics, 'run-1', 2500).insight.risk).toBe(
      '가상 구매는 실제 결제와 다를 수 있습니다. 수집 21일째라 진열 초기 조회자의 반응이 크게 반영되었을 수 있습니다.',
    );
  });

  it('판정 카드의 가격 근거도 "평균"으로 쓴다(첫 상품 카드 포함)', () => {
    const cards = mockProductMetrics(FIRST.id, ALL, 'week')!.proposed?.judgements ?? [];
    expect(cards.find((card) => card.key === 'price')?.basis).toBe(
      '평균 대비 +9.4%, 참고 범위 안 · ‘비싸다’ 28.8%(응답 52명)',
    );
    for (const card of cards) expect(card.basis).not.toContain('중앙값');
  });
});
