import { describe, expect, it } from 'vitest';
import { MOCK_COMPANY_PRODUCTS, MOCK_DASHBOARD_PERIODS } from '../dashboard/dashboardMocks';
import { createMockInsightApi } from './insightMocks';

const [FIRST, SECOND] = MOCK_COMPANY_PRODUCTS;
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

  it('작업마다 실행 ID가 다르다', async () => {
    const a = (await pollAll(FIRST.id)).jobs[0].traceId;
    const b = (await pollAll(FIRST.id)).jobs[0].traceId;
    expect(a).not.toBe(b);
  });
});
