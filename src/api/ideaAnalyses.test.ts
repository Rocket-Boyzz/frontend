import { afterEach, describe, expect, it } from 'vitest';
import { MOCK_IDEA_ANALYSIS_RESULT } from '../pages/biz/ideaAnalysisMocks';
import { errorBody, mockApi } from '../test/mockApi';
import { CLIENT_ERROR_CODES } from './apiError';
import { getIdeaAnalysisJob, submitIdeaAnalysis } from './ideaAnalyses';

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
});

const ACCEPTED = {
  jobId: 'job-1',
  type: 'idea_analysis',
  status: 'CREATED',
  statusUrl: '/api/v1/ai-jobs/job-1',
};

describe('ROC-42 1차 분석 접수 POST /idea-analyses', () => {
  it('한 줄 소개를 { oneLiner }로 보내고 202의 jobId·상태·조회 주소를 받는다', async () => {
    server = mockApi(() => ({ status: 202, data: ACCEPTED }));

    const accepted = await submitIdeaAnalysis('매콤 닭가슴살 컵밥');

    expect(server.calls[0]).toMatchObject({
      method: 'POST',
      url: '/idea-analyses',
      body: { oneLiner: '매콤 닭가슴살 컵밥' },
    });
    expect(accepted).toEqual(ACCEPTED);
  });

  it('접수 응답의 상태가 CREATED가 아니어도 아는 상태면 받는다(접수부터 FAILED일 수 있다)', async () => {
    server = mockApi(() => ({ status: 202, data: { ...ACCEPTED, status: 'FAILED' } }));

    await expect(submitIdeaAnalysis('소개')).resolves.toMatchObject({ status: 'FAILED' });
  });

  it.each([
    [400, 'ONE_LINER_REQUIRED', '한 줄 소개를 입력해 주세요.'],
    [400, 'INVALID_INPUT', '입력 값을 확인해 주세요.'],
    [401, 'UNAUTHORIZED', '로그인이 필요합니다.'],
    [403, 'FORBIDDEN', '접근 권한이 없습니다.'],
    [503, 'AI_UNAVAILABLE', 'AI 서버에 연결하지 못했습니다.'],
    [500, 'INTERNAL_ERROR', '서버 내부 오류가 발생했습니다.'],
  ])('%i %s 오류는 서버 code·status 그대로 ApiError로 던진다', async (status, code, message) => {
    server = mockApi(() => ({ status, data: errorBody(code, message) }));

    await expect(submitIdeaAnalysis('소개')).rejects.toMatchObject({
      status,
      code,
      message,
      requestId: 'req_test',
    });
  });

  it('200자 초과 INVALID_INPUT의 details.fields를 읽는다', async () => {
    const fields = [{ field: 'oneLiner', reason: '200자 이하여야 합니다.' }];
    server = mockApi(() => ({
      status: 400,
      data: errorBody('INVALID_INPUT', '입력 값을 확인해 주세요.', { fields }),
    }));

    await expect(submitIdeaAnalysis('가'.repeat(201))).rejects.toMatchObject({
      code: 'INVALID_INPUT',
      details: { fields },
    });
  });

  it('연결하지 못하면 NETWORK_ERROR로 던진다', async () => {
    server = mockApi(() => 'network-error');

    await expect(submitIdeaAnalysis('소개')).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.network,
    });
  });

  it.each([
    ['jobId가 없음', { ...ACCEPTED, jobId: undefined }],
    ['type이 다름', { ...ACCEPTED, type: 'insight' }],
    ['모르는 상태', { ...ACCEPTED, status: 'PAUSED' }],
    ['statusUrl이 없음', { ...ACCEPTED, statusUrl: undefined }],
    ['본문이 객체가 아님', 'ok'],
  ])('202여도 모양이 다르면(%s) UNEXPECTED_RESPONSE로 던진다', async (_name, data) => {
    server = mockApi(() => ({ status: 202, data }));

    await expect(submitIdeaAnalysis('소개')).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
      status: 202,
    });
  });
});

describe('ROC-42 작업 조회 GET /ai-jobs/{jobId}', () => {
  // 서버는 작업 응답에 traceId(실행 ID)를 계속 보낸다. 화면이 쓰지 않아 읽은 결과에는 없다(ROC-313).
  const RUNNING = { jobId: 'job-1', type: 'idea_analysis', status: 'RUNNING', traceId: 'run-1' };
  const RUNNING_JOB = { jobId: 'job-1', type: 'idea_analysis', status: 'RUNNING' };

  it('진행 중 응답은 값이 있는 키만 받는다(result·error 없음)', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { ...RUNNING, createdAt: '2026-11-05T01:00:00Z' },
    }));

    const job = await getIdeaAnalysisJob('job-1');

    expect(server.calls[0]).toMatchObject({ method: 'GET', url: '/ai-jobs/job-1' });
    expect(job).toEqual({ ...RUNNING_JOB, createdAt: '2026-11-05T01:00:00Z' });
  });

  it('CREATED는 traceId가 아직 없어도 받는다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { jobId: 'job-1', type: 'idea_analysis', status: 'CREATED' },
    }));

    await expect(getIdeaAnalysisJob('job-1')).resolves.toEqual({
      jobId: 'job-1',
      type: 'idea_analysis',
      status: 'CREATED',
    });
  });

  it('jobId는 경로에 안전하게 넣는다', async () => {
    server = mockApi(() => ({ status: 200, data: { ...RUNNING, jobId: 'a/b' } }));

    await getIdeaAnalysisJob('a/b');

    expect(server.calls[0].url).toBe('/ai-jobs/a%2Fb');
  });

  it('COMPLETED는 result를 그대로 받는다', async () => {
    const result = MOCK_IDEA_ANALYSIS_RESULT;
    server = mockApi(() => ({ status: 200, data: { ...RUNNING, status: 'COMPLETED', result } }));

    const job = await getIdeaAnalysisJob('job-1');

    expect(job.status).toBe('COMPLETED');
    expect(job.result?.category.id).toBe(MOCK_IDEA_ANALYSIS_RESULT.category.id);
    expect(job.result?.trend?.cards).toEqual(MOCK_IDEA_ANALYSIS_RESULT.trend?.cards);
  });

  it('priceStats가 null인 완료 결과도 받는다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: {
        ...RUNNING,
        status: 'COMPLETED',
        result: { ...MOCK_IDEA_ANALYSIS_RESULT, priceStats: null },
      },
    }));

    await expect(getIdeaAnalysisJob('job-1')).resolves.toMatchObject({
      result: { priceStats: null },
    });
  });

  it('FAILED는 error의 code·message·details를 받는다', async () => {
    const error = {
      code: 'CATEGORY_UNMAPPED',
      message: '분류할 수 없습니다.',
      details: { attempts: 3 },
    };
    server = mockApi(() => ({ status: 200, data: { ...RUNNING, status: 'FAILED', error } }));

    await expect(getIdeaAnalysisJob('job-1')).resolves.toMatchObject({ status: 'FAILED', error });
  });

  it('FAILED인데 error가 없거나 읽을 수 없으면 error 없이 받는다(화면 기본 문구)', async () => {
    server = mockApi(() => ({ status: 200, data: { ...RUNNING, status: 'FAILED' } }));
    await expect(getIdeaAnalysisJob('job-1')).resolves.toEqual({
      ...RUNNING_JOB,
      status: 'FAILED',
    });

    server.restore();
    server = mockApi(() => ({
      status: 200,
      data: { ...RUNNING, status: 'FAILED', error: { message: 'code 없음' } },
    }));
    const job = await getIdeaAnalysisJob('job-1');
    expect(job.status).toBe('FAILED');
    expect(job.error).toBeUndefined();
  });

  it('FAILED error.details의 traceId는 오류에 싣지 않는다(ROC-313)', async () => {
    server = mockApi(() => ({
      status: 200,
      data: {
        ...RUNNING,
        status: 'FAILED',
        error: { code: 'INTERNAL_ERROR', message: '', details: { traceId: 'run-9', attempts: 1 } },
      },
    }));

    const job = await getIdeaAnalysisJob('job-1');

    expect(job.error?.details).toEqual({ attempts: 1 });
  });

  it('traceId는 어떤 모양이어도 응답을 거부하지 않고 읽지 않는다(ROC-313)', async () => {
    server = mockApi(() => ({ status: 200, data: { ...RUNNING, traceId: 1 } }));

    await expect(getIdeaAnalysisJob('job-1')).resolves.toEqual(RUNNING_JOB);
  });

  it.each([
    ['404 JOB_NOT_FOUND', 404, 'JOB_NOT_FOUND'],
    ['403 FORBIDDEN_COMPANY', 403, 'FORBIDDEN_COMPANY'],
    ['403 FORBIDDEN', 403, 'FORBIDDEN'],
    ['503 AI_UNAVAILABLE', 503, 'AI_UNAVAILABLE'],
    ['504 AI_TIMEOUT', 504, 'AI_TIMEOUT'],
  ])('%s는 서버 code·status 그대로 ApiError로 던진다', async (_name, status, code) => {
    server = mockApi(() => ({ status, data: errorBody(code, '메시지') }));

    await expect(getIdeaAnalysisJob('job-1')).rejects.toMatchObject({
      status,
      code,
      requestId: 'req_test',
    });
  });

  it.each([
    ['모르는 상태', { ...RUNNING, status: 'PAUSED' }],
    ['WAITING(브라우저에는 RUNNING으로만 온다)', { ...RUNNING, status: 'WAITING' }],
    ['type이 idea_analysis가 아님', { ...RUNNING, type: 'insight' }],
    ['jobId가 없음', { ...RUNNING, jobId: undefined }],
    ['COMPLETED인데 result가 없음', { ...RUNNING, status: 'COMPLETED' }],
    [
      'COMPLETED인데 result 모양이 다름(예전 trends[])',
      { ...RUNNING, status: 'COMPLETED', result: { oneLiner: '소개', trends: [] } },
    ],
    ['본문이 배열', []],
  ])('200이어도 %s이면 예외 대신 UNEXPECTED_RESPONSE ApiError로 던진다', async (_name, data) => {
    server = mockApi(() => ({ status: 200, data }));

    await expect(getIdeaAnalysisJob('job-1')).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
      status: 200,
    });
  });
});
