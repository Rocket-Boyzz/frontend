import { afterEach, describe, expect, it } from 'vitest';
import { errorBody, mockApi } from '../test/mockApi';
import { CLIENT_ERROR_CODES } from './apiError';
import { getIntroDraftJob, submitIntroDraft } from './introDrafts';

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
});

const ACCEPTED = {
  jobId: 'job-9',
  type: 'intro_draft',
  status: 'CREATED',
  statusUrl: '/api/v1/ai-jobs/job-9',
};

const REQUEST = {
  name: '버터풍미 오징어채',
  categoryId: 101,
  price: 4900,
  unitLabel: '200g · 1개',
  keyFeatures: '버터 풍미 / 부드러운 식감',
};

const RESULT = {
  attempts: 1,
  description: '고소한 버터풍미로 더욱 맛있는 부드러운 오징어채.',
  productCheck: { result: 'pass', hits: [] },
  unknownNumbers: [],
};

describe('ROC-262 설명 초안 접수 POST /intro-drafts', () => {
  it('필수 5칸만 JSON 정수·문자열로 보내고 202의 jobId·상태·조회 주소를 받는다', async () => {
    server = mockApi(() => ({ status: 202, data: ACCEPTED }));

    const accepted = await submitIntroDraft(REQUEST);

    expect(server.calls[0]).toMatchObject({
      method: 'POST',
      url: '/intro-drafts',
      body: REQUEST,
    });
    expect(accepted).toEqual(ACCEPTED);
  });

  it('있는 선택 값(description·keywords·totalAmount)만 함께 보내고, 비어 있는 값은 보내지 않는다', async () => {
    server = mockApi(() => ({ status: 202, data: ACCEPTED }));

    await submitIntroDraft({
      ...REQUEST,
      description: '직접 쓴 설명',
      keywords: ['오징어채', '버터'],
      totalAmount: 200.5,
    });
    await submitIntroDraft({ ...REQUEST, description: '', keywords: [] });

    expect(server.calls[0].body).toEqual({
      ...REQUEST,
      description: '직접 쓴 설명',
      keywords: ['오징어채', '버터'],
      totalAmount: 200.5,
    });
    expect(server.calls[1].body).toEqual(REQUEST);
  });

  it('접수 응답의 상태가 이미 FAILED여도 아는 상태면 받는다', async () => {
    server = mockApi(() => ({ status: 202, data: { ...ACCEPTED, status: 'FAILED' } }));

    await expect(submitIntroDraft(REQUEST)).resolves.toMatchObject({ status: 'FAILED' });
  });

  it.each([
    ['type이 다른 응답', { ...ACCEPTED, type: 'idea_analysis' }],
    ['jobId가 없는 응답', { ...ACCEPTED, jobId: '' }],
    ['모르는 상태', { ...ACCEPTED, status: 'WAITING' }],
    ['객체가 아닌 응답', 'ok'],
  ])('%s은 예상과 다른 응답 오류로 던진다', async (_name, data) => {
    server = mockApi(() => ({ status: 202, data }));

    await expect(submitIntroDraft(REQUEST)).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
    });
  });

  it('필수 칸이 빠진 400 REQUIRED_FIELD_MISSING의 details.fields를 모두 읽는다', async () => {
    const fields = [
      { field: 'name', reason: '상품명을 입력해 주세요.' },
      { field: 'keyFeatures', reason: '핵심 특징을 입력해 주세요.' },
    ];
    server = mockApi(() => ({
      status: 400,
      data: errorBody('REQUIRED_FIELD_MISSING', '필수 값이 비어 있습니다.', { fields }),
    }));

    await expect(submitIntroDraft(REQUEST)).rejects.toMatchObject({
      status: 400,
      code: 'REQUIRED_FIELD_MISSING',
      details: { fields },
    });
  });

  it.each([
    [400, 'INVALID_INPUT', '입력 값을 확인해 주세요.'],
    [400, 'INVALID_TEST_PRICE', '테스트 가격은 100원 이상이어야 합니다.'],
    [400, 'TOO_MANY_KEYWORDS', '키워드는 최대 10개까지 입력할 수 있습니다.'],
    [401, 'UNAUTHORIZED', '로그인이 필요합니다.'],
    [403, 'FORBIDDEN', '접근 권한이 없습니다.'],
    [503, 'AI_UNAVAILABLE', 'AI 서버에 연결하지 못했습니다.'],
    [503, 'AI_BUDGET_EXCEEDED', 'AI 월 예산 상한에 도달했습니다.'],
    [504, 'AI_TIMEOUT', 'AI 처리 시간이 초과되었습니다.'],
  ])(
    '%i %s 오류는 서버 code·status·message 그대로 ApiError로 던진다',
    async (status, code, message) => {
      server = mockApi(() => ({ status, data: errorBody(code, message) }));

      await expect(submitIntroDraft(REQUEST)).rejects.toMatchObject({
        status,
        code,
        message,
        requestId: 'req_test',
      });
    },
  );

  it('연결하지 못하면 NETWORK_ERROR로 던진다', async () => {
    server = mockApi(() => 'network-error');

    await expect(submitIntroDraft(REQUEST)).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.network,
    });
  });
});

describe('ROC-262 설명 초안 작업 조회 GET /ai-jobs/{jobId}', () => {
  it('jobId를 경로에 넣어 조회하고 값이 없는 키는 빼고 읽는다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { jobId: 'job/9', type: 'intro_draft', status: 'RUNNING' },
    }));

    const job = await getIntroDraftJob('job/9');

    expect(server.calls[0]).toMatchObject({ method: 'GET', url: '/ai-jobs/job%2F9' });
    expect(job).toEqual({ jobId: 'job/9', type: 'intro_draft', status: 'RUNNING' });
  });

  it('완료하면 초안·검사 결과·걸린 표현·확인할 숫자를 읽고 최상위 traceId(실행 ID)는 읽지 않는다(ROC-313)', async () => {
    server = mockApi(() => ({
      status: 200,
      data: {
        jobId: 'job-9',
        type: 'intro_draft',
        status: 'COMPLETED',
        traceId: 'run-demo02',
        createdAt: '2026-11-10T00:00:00Z',
        result: {
          ...RESULT,
          productCheck: { result: 'fail', hits: [{ type: 'brand', text: '농심' }] },
          unknownNumbers: ['90%'],
        },
      },
    }));

    const job = await getIntroDraftJob('job-9');

    expect(job).toEqual({
      jobId: 'job-9',
      type: 'intro_draft',
      status: 'COMPLETED',
      createdAt: '2026-11-10T00:00:00Z',
      result: {
        attempts: 1,
        description: RESULT.description,
        productCheck: { result: 'fail', hits: [{ type: 'brand', text: '농심' }] },
        unknownNumbers: ['90%'],
      },
    });
  });

  it('unknownNumbers가 없으면 빈 목록이고, text가 없는 hit는 건너뛴다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: {
        jobId: 'job-9',
        type: 'intro_draft',
        status: 'COMPLETED',
        result: {
          description: '초안',
          productCheck: { result: 'fail', hits: [{ type: 'brand' }, { type: 'brand', text: 'A' }] },
        },
      },
    }));

    const job = await getIntroDraftJob('job-9');

    expect(job.result).toEqual({
      description: '초안',
      productCheck: { result: 'fail', hits: [{ type: 'brand', text: 'A' }] },
      unknownNumbers: [],
    });
  });

  it.each([
    ['result가 없는 완료', undefined],
    ['초안 문장이 빈 완료', { ...RESULT, description: '' }],
    ['검사 결과를 모르는 완료', { ...RESULT, productCheck: { result: 'unknown', hits: [] } }],
    ['검사 결과가 없는 완료', { ...RESULT, productCheck: undefined }],
  ])('%s는 초안을 지어낼 수 없어 예상과 다른 응답 오류로 던진다', async (_name, result) => {
    server = mockApi(() => ({
      status: 200,
      data: { jobId: 'job-9', type: 'intro_draft', status: 'COMPLETED', result },
    }));

    await expect(getIntroDraftJob('job-9')).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
    });
  });

  it('FAILED는 HTTP 오류가 아니라 200의 error로 받고 실행 ID는 남기지 않는다(ROC-313)', async () => {
    server = mockApi(() => ({
      status: 200,
      data: {
        jobId: 'job-9',
        type: 'intro_draft',
        status: 'FAILED',
        traceId: 'run-demo03',
        error: {
          code: 'AI_UNAVAILABLE',
          message: 'LLM 응답 오류로 3번 시도 모두 실패했습니다.',
          details: { traceId: 'run-demo03', attempts: 3 },
        },
      },
    }));

    const job = await getIntroDraftJob('job-9');

    expect(job).toEqual({
      jobId: 'job-9',
      type: 'intro_draft',
      status: 'FAILED',
      error: {
        code: 'AI_UNAVAILABLE',
        message: 'LLM 응답 오류로 3번 시도 모두 실패했습니다.',
        details: { attempts: 3 },
      },
    });
  });

  it('error의 code를 읽을 수 없는 FAILED는 error 없이 받는다(화면이 기본 문구를 쓴다)', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { jobId: 'job-9', type: 'intro_draft', status: 'FAILED' },
    }));

    const job = await getIntroDraftJob('job-9');

    expect(job.status).toBe('FAILED');
    expect(job.error).toBeUndefined();
  });

  it.each([
    ['type이 다른 작업', { jobId: 'job-9', type: 'insight', status: 'RUNNING' }],
    ['모르는 상태', { jobId: 'job-9', type: 'intro_draft', status: 'WAITING' }],
  ])('%s은 예상과 다른 응답 오류로 던진다', async (_name, data) => {
    server = mockApi(() => ({ status: 200, data }));

    await expect(getIntroDraftJob('job-9')).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
    });
  });

  it('traceId는 어떤 모양이어도 응답을 거부하지 않고 읽지 않는다(ROC-313)', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { jobId: 'job-9', type: 'intro_draft', status: 'RUNNING', traceId: 1 },
    }));

    await expect(getIntroDraftJob('job-9')).resolves.toEqual({
      jobId: 'job-9',
      type: 'intro_draft',
      status: 'RUNNING',
    });
  });

  it.each([
    [404, 'JOB_NOT_FOUND', '작업을 찾을 수 없습니다.'],
    [403, 'FORBIDDEN_COMPANY', '다른 기업의 작업입니다.'],
    [503, 'AI_UNAVAILABLE', 'AI 서버에 연결하지 못했습니다.'],
    [504, 'AI_TIMEOUT', 'AI 처리 시간이 초과되었습니다.'],
  ])(
    '%i %s 조회 오류는 서버 code·status 그대로 ApiError로 던진다',
    async (status, code, message) => {
      server = mockApi(() => ({ status, data: errorBody(code, message) }));

      await expect(getIntroDraftJob('job-9')).rejects.toMatchObject({ status, code, message });
    },
  );
});
