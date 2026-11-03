import { describe, expect, it } from 'vitest';
import {
  MOCK_COMPANY_PRODUCTS,
  MOCK_DASHBOARD_PERIODS,
  mockProductMetrics,
} from '../dashboard/dashboardMocks';
import { createMockInsightApi } from './insightMocks';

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
    expect(insight.evidence).toEqual([
      { metric: '고유 조회자 수', value: core.uniqueViewers, unit: 'count' },
      { metric: '고유 구매자 수', value: core.uniqueBuyers, unit: 'count' },
      { metric: '가상 구매 전환율', value: expect.any(Number), unit: 'rate' },
    ]);
    expect(insight.target).toContain('핵심 타깃 후보를 정하지 않았습니다');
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
