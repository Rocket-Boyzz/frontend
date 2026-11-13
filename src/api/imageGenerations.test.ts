import { afterEach, describe, expect, it } from 'vitest';
import { errorBody, mockApi } from '../test/mockApi';
import { CLIENT_ERROR_CODES } from './apiError';
import { getImageGenerationJob, submitImageGeneration } from './imageGenerations';

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
});

const ACCEPTED = {
  jobId: 'job-img-1',
  type: 'image_draft',
  status: 'CREATED',
  statusUrl: '/api/v1/ai-jobs/job-img-1',
  attemptNo: 1,
  remainingRetries: 2,
};

const REQUEST = {
  generationGroupId: '3f2b6c1e-0000-4000-8000-000000000001',
  name: '버터풍미 오징어채',
  categoryId: 101,
  keyFeatures: '버터 풍미 / 부드러운 식감',
};

const IMAGE = { id: 'img-1', url: 'https://cdn.example/img-1.webp', mimeType: 'image/webp' };

describe('ROC-306 대표 이미지 생성 접수 POST /product-image-generations', () => {
  it('그룹 id·상품명·소분류 id·특징 문자열을 보내고 202의 시도 번호·남은 횟수를 받는다', async () => {
    server = mockApi(() => ({ status: 202, data: ACCEPTED }));

    const accepted = await submitImageGeneration(REQUEST);

    expect(server.calls[0]).toMatchObject({
      method: 'POST',
      url: '/product-image-generations',
      body: REQUEST,
    });
    expect(accepted).toEqual(ACCEPTED);
  });

  it('키워드는 있을 때만 보낸다', async () => {
    server = mockApi(() => ({ status: 202, data: ACCEPTED }));

    await submitImageGeneration({ ...REQUEST, keywords: ['오징어채', '버터'] });
    await submitImageGeneration({ ...REQUEST, keywords: [] });

    expect(server.calls[0].body).toEqual({ ...REQUEST, keywords: ['오징어채', '버터'] });
    expect(server.calls[1].body).toEqual(REQUEST);
  });

  it.each([
    ['type이 다른 응답', { ...ACCEPTED, type: 'intro_draft' }],
    ['jobId가 없는 응답', { ...ACCEPTED, jobId: '' }],
    ['모르는 상태', { ...ACCEPTED, status: 'WAITING' }],
    ['시도 번호가 없는 응답', { ...ACCEPTED, attemptNo: undefined }],
    ['남은 횟수가 음수인 응답', { ...ACCEPTED, remainingRetries: -1 }],
  ])('%s은 예상과 다른 응답 오류로 던진다', async (_name, data) => {
    server = mockApi(() => ({ status: 202, data }));

    await expect(submitImageGeneration(REQUEST)).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
    });
  });

  it.each([
    [
      409,
      'IMAGE_GENERATION_LIMIT',
      '대표 이미지는 처음 만들기와 다시 만들기를 합쳐 최대 3번까지 만들 수 있습니다.',
    ],
    [409, 'IMAGE_INPUT_UNCHANGED', '상품 정보를 바꾸면 대표 이미지를 다시 만들 수 있습니다.'],
    [
      409,
      'IMAGE_GENERATION_IN_PROGRESS',
      '대표 이미지를 만드는 중입니다. 잠시 후 결과를 확인해 주세요.',
    ],
    [
      429,
      'IMAGE_GENERATION_DAILY_LIMIT',
      '오늘 만들 수 있는 대표 이미지 횟수를 모두 사용했습니다. 내일 다시 시도해 주세요.',
    ],
    [503, 'AI_UNAVAILABLE', 'AI 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.'],
    [503, 'AI_BUDGET_EXCEEDED', 'AI 월 예산 상한에 도달했습니다.'],
  ])(
    '%i %s 오류는 서버 code·status·message 그대로 ApiError로 던진다',
    async (status, code, message) => {
      server = mockApi(() => ({ status, data: errorBody(code, message) }));

      await expect(submitImageGeneration(REQUEST)).rejects.toMatchObject({
        status,
        code,
        message,
        requestId: 'req_test',
      });
    },
  );
});

describe('ROC-306 대표 이미지 생성 작업 조회 GET /ai-jobs/{jobId}', () => {
  it('완료하면 이미지·시도 번호·남은 횟수만 읽고 check·style은 읽지 않는다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: {
        jobId: 'job-img-1',
        type: 'image_draft',
        status: 'COMPLETED',
        // 서버는 traceId(실행 ID)를 계속 보내지만 화면이 쓰지 않아 읽지 않는다(ROC-313).
        traceId: 'run-img-1',
        result: {
          image: IMAGE,
          style: 'package',
          check: { result: 'warn', reasons: ['brand_trace'] },
          attemptNo: 2,
          remainingRetries: 1,
        },
      },
    }));

    const job = await getImageGenerationJob('job-img-1');

    expect(server.calls[0]).toMatchObject({ method: 'GET', url: '/ai-jobs/job-img-1' });
    expect(job).toEqual({
      jobId: 'job-img-1',
      type: 'image_draft',
      status: 'COMPLETED',
      result: { image: IMAGE, attemptNo: 2, remainingRetries: 1 },
    });
    expect(job.result).not.toHaveProperty('check');
    expect(job.result).not.toHaveProperty('style');
  });

  it('ai 레포 기준으로 check·style이 없는 결과도 읽는다(있어도 읽지 않는다)', async () => {
    server = mockApi(() => ({
      status: 200,
      data: {
        jobId: 'job-img-1',
        type: 'image_draft',
        status: 'COMPLETED',
        result: { image: IMAGE, attemptNo: 1, remainingRetries: 2 },
      },
    }));

    await expect(getImageGenerationJob('job-img-1')).resolves.toMatchObject({
      status: 'COMPLETED',
      result: { image: IMAGE, attemptNo: 1, remainingRetries: 2 },
    });
  });

  it('backend가 check를 unchecked로 채워 보내도 읽는다(값은 버린다)', async () => {
    server = mockApi(() => ({
      status: 200,
      data: {
        jobId: 'job-img-1',
        type: 'image_draft',
        status: 'COMPLETED',
        result: {
          image: IMAGE,
          style: null,
          check: { result: 'unchecked', reasons: [] },
          attemptNo: 1,
          remainingRetries: 2,
        },
      },
    }));

    const job = await getImageGenerationJob('job-img-1');

    expect(job.result).toEqual({ image: IMAGE, attemptNo: 1, remainingRetries: 2 });
  });

  it('완료인데 이미지가 없으면 예상과 다른 응답 오류로 던진다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: {
        jobId: 'job-img-1',
        type: 'image_draft',
        status: 'COMPLETED',
        result: { attemptNo: 1, remainingRetries: 2 },
      },
    }));

    await expect(getImageGenerationJob('job-img-1')).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
    });
  });

  it('실패한 작업은 200 응답의 error를 읽는다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: {
        jobId: 'job-img-1',
        type: 'image_draft',
        status: 'FAILED',
        error: { code: 'IMAGE_GENERATION_FAILED', message: '이미지를 만들지 못했습니다.' },
      },
    }));

    const job = await getImageGenerationJob('job-img-1');

    expect(job.status).toBe('FAILED');
    expect(job.error).toEqual({
      code: 'IMAGE_GENERATION_FAILED',
      message: '이미지를 만들지 못했습니다.',
    });
  });

  it('진행 중이면 값이 없는 키는 빼고 읽는다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { jobId: 'job-img-1', type: 'image_draft', status: 'RUNNING' },
    }));

    await expect(getImageGenerationJob('job-img-1')).resolves.toEqual({
      jobId: 'job-img-1',
      type: 'image_draft',
      status: 'RUNNING',
    });
  });

  it('traceId는 어떤 모양이어도 응답을 거부하지 않고 읽지 않는다(ROC-313)', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { jobId: 'job-img-1', type: 'image_draft', status: 'RUNNING', traceId: 1 },
    }));

    await expect(getImageGenerationJob('job-img-1')).resolves.toEqual({
      jobId: 'job-img-1',
      type: 'image_draft',
      status: 'RUNNING',
    });
  });

  it('실패 error.details의 traceId는 오류에 싣지 않는다(ROC-313)', async () => {
    server = mockApi(() => ({
      status: 200,
      data: {
        jobId: 'job-img-1',
        type: 'image_draft',
        status: 'FAILED',
        error: {
          code: 'IMAGE_GENERATION_FAILED',
          message: '',
          details: { traceId: 'run-img-9', attempts: 3 },
        },
      },
    }));

    const job = await getImageGenerationJob('job-img-1');

    expect(job.error?.details).toEqual({ attempts: 3 });
  });
});
