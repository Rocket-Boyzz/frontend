import { afterEach, describe, expect, it } from 'vitest';
import type { InsightResult } from '../pages/insights/insightTypes';
import { errorBody, mockApi } from '../test/mockApi';
import { CLIENT_ERROR_CODES } from './apiError';
import { getInsightJob, insightHistoryApi, insightJobApi, submitInsight } from './insights';

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
});

const PERIOD = { id: 'all', from: '2026-10-05', to: '2026-10-25' };
const PRODUCT_ID = 'p-1';
const INSIGHTS_URL = '/company/products/p-1/insights';

const ACCEPTED = {
  jobId: 'job-1',
  type: 'insight',
  status: 'CREATED',
  statusUrl: '/api/v1/ai-jobs/job-1',
};

/** 실제 AI가 내는 결과 모양: evidence에 unit이 없고, 비율은 퍼센트 값이며, traceId·generatedAt은 결과 안에 없다. */
const RESULT: InsightResult = {
  attempts: 1,
  insight: {
    conclusion: '한 줄 결론',
    summary: '요약',
    evidence: [
      { metric: '고유 조회자 수', value: 214 },
      { metric: '가상 구매 전환율(%)', value: 33.2 },
      { metric: '기존 상품 대비 상대 반응(배)', value: 1.51 },
    ],
    target: '타깃',
    improve: '가격',
    limit: '한계',
    risk: '위험',
    next: ['다음 검증'],
  },
  checks: {
    schema: 'pass',
    numbers: 'pass',
    bannedPhrases: 'pass',
    smallSample: 'pass',
    judgement: 'pass',
  },
  failedAttempts: [],
};

describe('ROC-62 인사이트 접수 POST /company/products/{productId}/insights', () => {
  it('기간을 { from, to }로 보내고 202의 jobId·상태·조회 주소를 받는다', async () => {
    server = mockApi(() => ({ status: 202, data: ACCEPTED }));

    const accepted = await submitInsight({ productId: PRODUCT_ID, period: PERIOD });

    expect(server.calls[0]).toMatchObject({
      method: 'POST',
      url: INSIGHTS_URL,
      body: { from: '2026-10-05', to: '2026-10-25' },
    });
    expect(accepted).toEqual(ACCEPTED);
  });

  it('같은 날 완료 결과를 다시 쓴 202 COMPLETED의 regenerableAt을 받는다(result는 없다)', async () => {
    server = mockApi(() => ({
      status: 202,
      data: { ...ACCEPTED, status: 'COMPLETED', regenerableAt: '2026-10-26T15:00:00Z' },
    }));

    await expect(submitInsight({ productId: PRODUCT_ID, period: PERIOD })).resolves.toEqual({
      ...ACCEPTED,
      status: 'COMPLETED',
      regenerableAt: '2026-10-26T15:00:00Z',
    });
  });

  it('jobId가 없거나 모르는 상태이거나 type이 insight가 아니면 예상과 다른 응답 오류로 던진다', async () => {
    for (const data of [
      { ...ACCEPTED, jobId: '' },
      { ...ACCEPTED, status: 'WAITING' },
      { ...ACCEPTED, type: 'idea_analysis' },
    ]) {
      server?.restore();
      server = mockApi(() => ({ status: 202, data }));
      await expect(submitInsight({ productId: PRODUCT_ID, period: PERIOD })).rejects.toMatchObject({
        code: CLIENT_ERROR_CODES.unexpectedResponse,
      });
    }
  });

  it.each([
    [403, 'FORBIDDEN'],
    [403, 'FORBIDDEN_COMPANY'],
    [404, 'PRODUCT_NOT_FOUND'],
    [400, 'INVALID_RANGE'],
    [422, 'NO_DATA'],
    [503, 'AI_BUDGET_EXCEEDED'],
    [503, 'AI_UNAVAILABLE'],
    [504, 'AI_TIMEOUT'],
    [500, 'INTERNAL_ERROR'],
  ])('%i %s 오류는 서버 code·status 그대로 ApiError로 던진다', async (status, code) => {
    server = mockApi(() => ({ status, data: errorBody(code, '서버 문구') }));

    await expect(submitInsight({ productId: PRODUCT_ID, period: PERIOD })).rejects.toMatchObject({
      status,
      code,
      message: '서버 문구',
      requestId: 'req_test',
    });
  });

  it('상품 id는 주소에 안전하게 넣는다', async () => {
    server = mockApi(() => ({ status: 202, data: ACCEPTED }));

    await insightJobApi.submit({ productId: 'a/b', period: PERIOD });

    expect(server.calls[0].url).toBe('/company/products/a%2Fb/insights');
  });
});

describe('ROC-62 인사이트 작업 조회 GET /ai-jobs/{jobId}', () => {
  it('진행 중 응답은 값이 없는 키가 빠져도 읽는다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: {
        jobId: 'job-1',
        type: 'insight',
        status: 'RUNNING',
        createdAt: '2026-10-26T00:00:00Z',
      },
    }));

    const job = await getInsightJob('job-1');

    expect(server.calls[0]).toMatchObject({ method: 'GET', url: '/ai-jobs/job-1' });
    expect(job).toMatchObject({ jobId: 'job-1', status: 'RUNNING' });
    expect(job).not.toHaveProperty('result');
    expect(job).not.toHaveProperty('traceId');
  });

  it('완료 응답은 결과와 최상위 generatedAt·regenerableAt·insightId를 읽고 traceId(실행 ID)는 읽지 않는다(ROC-313)', async () => {
    server = mockApi(() => ({
      status: 200,
      data: {
        jobId: 'job-1',
        type: 'insight',
        status: 'COMPLETED',
        traceId: 'run-1',
        createdAt: '2026-10-26T00:00:00Z',
        generatedAt: '2026-10-26T00:12:00Z',
        regenerableAt: '2026-10-26T15:00:00Z',
        insightId: 'ins-1',
        result: RESULT,
      },
    }));

    await expect(getInsightJob('job-1')).resolves.toEqual({
      jobId: 'job-1',
      type: 'insight',
      status: 'COMPLETED',
      createdAt: '2026-10-26T00:00:00Z',
      generatedAt: '2026-10-26T00:12:00Z',
      regenerableAt: '2026-10-26T15:00:00Z',
      insightId: 'ins-1',
      result: RESULT,
    });
  });

  it('이전 모양(evidence의 unit, 결과 안의 traceId·generatedAt)도 깨지지 않고 그대로 읽는다', async () => {
    const legacy = {
      ...RESULT,
      traceId: 'run-old',
      generatedAt: '2026-10-26T00:12:00Z',
      insight: {
        ...RESULT.insight,
        evidence: [{ metric: '가상 구매 전환율', value: 0.332, unit: 'rate' }],
      },
    };
    server = mockApi(() => ({
      status: 200,
      data: { jobId: 'job-1', type: 'insight', status: 'COMPLETED', result: legacy },
    }));

    const job = await getInsightJob('job-1');

    expect(job.result).toEqual(legacy);
  });

  it('검사를 통과하지 못한 결과도 모양이 맞으면 그대로 넘긴다(보일지는 화면이 검사로 정한다)', async () => {
    const failedChecks = { ...RESULT, checks: { ...RESULT.checks, numbers: 'fail' } };
    server = mockApi(() => ({
      status: 200,
      data: { jobId: 'job-1', type: 'insight', status: 'COMPLETED', result: failedChecks },
    }));

    await expect(getInsightJob('job-1')).resolves.toMatchObject({ result: failedChecks });
  });

  it('완료인데 결과가 없거나 insight가 객체가 아니거나 checks가 없으면 지어내지 않고 예상과 다른 응답 오류로 던진다', async () => {
    for (const result of [
      undefined,
      'text',
      { checks: {} },
      { insight: 'x', checks: {} },
      { insight: [], checks: {} },
      { insight: null, checks: {} },
      { insight: {} },
      { insight: {}, checks: 'pass' },
    ]) {
      server?.restore();
      server = mockApi(() => ({
        status: 200,
        data: { jobId: 'job-1', type: 'insight', status: 'COMPLETED', result },
      }));
      await expect(getInsightJob('job-1')).rejects.toMatchObject({
        code: CLIENT_ERROR_CODES.unexpectedResponse,
      });
    }
  });

  it('ROC-219 insight 안의 항목이 빠지거나 타입이 달라도 오류로 던지지 않고 그대로 넘긴다(항목 단위 대체는 화면이 한다)', async () => {
    const partial = {
      ...RESULT,
      insight: { conclusion: 3, evidence: 'x', next: [1], charts: { summary: 'yes' } },
    };
    server = mockApi(() => ({
      status: 200,
      data: { jobId: 'job-1', type: 'insight', status: 'COMPLETED', result: partial },
    }));

    const job = await getInsightJob('job-1');

    expect(job.result).toEqual(partial);
  });

  it('실패 응답의 error(code·message·details.attempts)를 읽고 traceId(실행 ID)는 읽지 않는다(ROC-313)', async () => {
    server = mockApi(() => ({
      status: 200,
      data: {
        jobId: 'job-1',
        type: 'insight',
        status: 'FAILED',
        traceId: 'run-9',
        error: {
          code: 'INSIGHT_FAILED',
          message: '인사이트를 만들지 못했습니다. 잠시 후 다시 시도해 주세요.',
          details: { traceId: 'run-9', attempts: 3 },
        },
      },
    }));

    const job = await getInsightJob('job-1');

    expect(job).toMatchObject({
      status: 'FAILED',
      error: {
        code: 'INSIGHT_FAILED',
        message: '인사이트를 만들지 못했습니다. 잠시 후 다시 시도해 주세요.',
        details: { attempts: 3 },
      },
    });
    expect(job).not.toHaveProperty('traceId');
    expect(job.error?.details).not.toHaveProperty('traceId');
  });

  it('이전 실패 코드(INSIGHT_VALIDATION_FAILED·AI_UNAVAILABLE)와 NO_DATA도 코드 그대로 읽는다', async () => {
    for (const code of ['INSIGHT_VALIDATION_FAILED', 'AI_UNAVAILABLE', 'NO_DATA']) {
      server?.restore();
      server = mockApi(() => ({
        status: 200,
        data: { jobId: 'job-1', type: 'insight', status: 'FAILED', error: { code, message: 'm' } },
      }));
      await expect(getInsightJob('job-1')).resolves.toMatchObject({ error: { code } });
    }
  });

  it('실패인데 error가 없거나 code를 읽을 수 없으면 error 없이 돌려준다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { jobId: 'job-1', type: 'insight', status: 'FAILED', error: { message: '문구만' } },
    }));

    const job = await getInsightJob('job-1');

    expect(job.status).toBe('FAILED');
    expect(job).not.toHaveProperty('error');
  });

  it('모르는 상태는 실패로 본다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { jobId: 'job-1', type: 'insight', status: 'WAITING' },
    }));

    await expect(getInsightJob('job-1')).resolves.toMatchObject({ status: 'FAILED' });
  });

  it('type이 insight가 아닌 작업(1차 분석 등)은 결과를 읽지 않고 예상과 다른 응답 오류로 던진다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { jobId: 'job-1', type: 'idea_analysis', status: 'RUNNING' },
    }));

    await expect(getInsightJob('job-1')).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
    });
  });

  it('jobId가 없는 응답은 예상과 다른 응답 오류로 던진다', async () => {
    server = mockApi(() => ({ status: 200, data: { status: 'RUNNING' } }));

    await expect(getInsightJob('job-1')).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
    });
  });

  it.each([
    [404, 'JOB_NOT_FOUND'],
    [403, 'FORBIDDEN_COMPANY'],
    [503, 'AI_UNAVAILABLE'],
    [504, 'AI_TIMEOUT'],
  ])('%i %s 오류는 서버 code·status 그대로 ApiError로 던진다', async (status, code) => {
    server = mockApi(() => ({ status, data: errorBody(code, '서버 문구') }));

    await expect(insightJobApi.getJob('job-1')).rejects.toMatchObject({ status, code });
  });
});

describe('ROC-62 생성 기록 목록 GET /company/products/{productId}/insights?from&to', () => {
  it('기간을 쿼리로 보내고 기록·canCreateToday·regenerableAt을 읽는다(기록의 traceId는 읽지 않는다)', async () => {
    server = mockApi(() => ({
      status: 200,
      data: {
        from: '2026-10-05',
        to: '2026-10-25',
        items: [
          { id: 'ins-2', generatedAt: '2026-10-26T00:12:00Z', traceId: 'run-2' },
          { id: 'ins-1', generatedAt: '2026-10-25T00:12:00Z' },
        ],
        canCreateToday: false,
        regenerableAt: '2026-10-26T15:00:00Z',
      },
    }));

    const list = await insightHistoryApi.list({ productId: PRODUCT_ID, period: PERIOD });

    expect(server.calls[0]).toMatchObject({
      method: 'GET',
      url: `${INSIGHTS_URL}?from=2026-10-05&to=2026-10-25`,
    });
    expect(list).toEqual({
      items: [
        { id: 'ins-2', generatedAt: '2026-10-26T00:12:00Z' },
        { id: 'ins-1', generatedAt: '2026-10-25T00:12:00Z' },
      ],
      canCreateToday: false,
      regenerableAt: '2026-10-26T15:00:00Z',
    });
  });

  it('기록이 없으면 빈 목록이고, regenerableAt 키는 없다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { from: '2026-10-05', to: '2026-10-25', items: [], canCreateToday: true },
    }));

    const list = await insightHistoryApi.list({ productId: PRODUCT_ID, period: PERIOD });

    expect(list).toEqual({ items: [], canCreateToday: true });
  });

  it('id·generatedAt을 읽을 수 없는 기록은 건너뛴다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: {
        items: [{ id: '', generatedAt: 'x' }, { generatedAt: 'x' }, { id: 'ok', generatedAt: 'y' }],
        canCreateToday: true,
      },
    }));

    const list = await insightHistoryApi.list({ productId: PRODUCT_ID, period: PERIOD });

    expect(list.items).toEqual([{ id: 'ok', generatedAt: 'y' }]);
  });

  it('items가 배열이 아니면 예상과 다른 응답 오류로 던진다', async () => {
    server = mockApi(() => ({ status: 200, data: { items: null, canCreateToday: true } }));

    await expect(
      insightHistoryApi.list({ productId: PRODUCT_ID, period: PERIOD }),
    ).rejects.toMatchObject({ code: CLIENT_ERROR_CODES.unexpectedResponse });
  });

  it.each([
    [403, 'FORBIDDEN_COMPANY'],
    [404, 'PRODUCT_NOT_FOUND'],
    [400, 'INVALID_RANGE'],
  ])('%i %s 오류는 서버 code·status 그대로 ApiError로 던진다', async (status, code) => {
    server = mockApi(() => ({ status, data: errorBody(code, '서버 문구') }));

    await expect(
      insightHistoryApi.list({ productId: PRODUCT_ID, period: PERIOD }),
    ).rejects.toMatchObject({ status, code });
  });
});

describe('ROC-62 생성 기록 상세 GET /company/products/{productId}/insights/{insightId}', () => {
  it('저장된 결과 JSON을 그대로(감싸지 않은 모양) 읽는다', async () => {
    server = mockApi(() => ({ status: 200, data: RESULT }));

    const result = await insightHistoryApi.get({ productId: PRODUCT_ID, insightId: 'ins-1' });

    expect(server.calls[0]).toMatchObject({ method: 'GET', url: `${INSIGHTS_URL}/ins-1` });
    expect(result).toEqual(RESULT);
  });

  it('결과 모양이 다르면(insight가 객체가 아니거나 checks가 없음) 예상과 다른 응답 오류로 던진다', async () => {
    server = mockApi(() => ({ status: 200, data: { insight: {} } }));

    await expect(
      insightHistoryApi.get({ productId: PRODUCT_ID, insightId: 'ins-1' }),
    ).rejects.toMatchObject({ code: CLIENT_ERROR_CODES.unexpectedResponse });
  });

  it.each([
    [404, 'NOT_FOUND'],
    [400, 'INVALID_INPUT'],
  ])('%i %s 오류는 서버 code·status 그대로 ApiError로 던진다', async (status, code) => {
    server = mockApi(() => ({ status, data: errorBody(code, '서버 문구') }));

    await expect(
      insightHistoryApi.get({ productId: PRODUCT_ID, insightId: 'ins-1' }),
    ).rejects.toMatchObject({ status, code });
  });
});
