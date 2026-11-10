import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, CLIENT_ERROR_CODES } from '../../api/apiError';
import { MAX_QUERY_RETRIES } from '../../api/queryRetry';
import { MOCK_IDEA_ANALYSIS_RESULT } from './ideaAnalysisMocks';
import { IDEA_JOB_STORAGE_KEY, loadIdeaJob, saveIdeaJob } from './ideaAnalysisStorage';
import type { IdeaAnalysisJob } from './ideaAnalysisTypes';
import { AI_JOB_POLL_INTERVAL_MS, type IdeaAnalysisApi, useIdeaAnalysis } from './useIdeaAnalysis';

/*
 * ROC-42: 실제 backend API(src/api/ideaAnalyses.ts)가 주는 응답·오류를 따르는 1차 분석 작업 흐름.
 * 같은 훅의 ROC-41 기본 흐름은 useIdeaAnalysis.test.ts가 확인한다.
 */

const ACCEPTED = {
  jobId: 'job-1',
  type: 'idea_analysis',
  status: 'CREATED',
  statusUrl: '/api/v1/ai-jobs/job-1',
} as const;
const NOW = new Date('2026-11-05T01:00:00.000Z');
const SAVED_JOB = { jobId: 'job-9', oneLiner: '소개', startedAt: NOW.toISOString() };

function job(partial: Partial<IdeaAnalysisJob>): IdeaAnalysisJob {
  return { jobId: 'job-1', type: 'idea_analysis', status: 'RUNNING', ...partial };
}

function apiReturning(...jobs: IdeaAnalysisJob[]): IdeaAnalysisApi {
  const getJob = vi.fn<IdeaAnalysisApi['getJob']>();
  jobs.forEach((next) => getJob.mockResolvedValueOnce(next));
  return { submit: vi.fn().mockResolvedValue(ACCEPTED), getJob };
}

function apiWithGetJob(getJob: IdeaAnalysisApi['getJob']): IdeaAnalysisApi {
  return { submit: vi.fn().mockResolvedValue(ACCEPTED), getJob };
}

function networkError() {
  return new ApiError({ status: null, code: CLIENT_ERROR_CODES.network, message: '' });
}

function serverError() {
  return new ApiError({ status: 503, code: 'AI_UNAVAILABLE', message: '', requestId: 'req_5' });
}

async function flush() {
  await act(async () => {});
}

async function nextPoll() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(AI_JOB_POLL_INTERVAL_MS);
  });
}

function renderAnalysis(api: IdeaAnalysisApi) {
  return renderHook(() => useIdeaAnalysis(api));
}

/** start를 부르고 접수 응답까지 처리한다. 조회는 2초 뒤부터다. */
async function startAndAccept(hook: ReturnType<typeof renderAnalysis>, oneLiner = '소개') {
  act(() => {
    void hook.result.current.start(oneLiner);
  });
  await flush();
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe('ROC-42 접수 오류별 처리(POST /idea-analyses)', () => {
  it.each([
    [400, 'ONE_LINER_REQUIRED', '한 줄 소개를 입력해 주세요.'],
    [400, 'INVALID_INPUT', '입력 값을 확인해 주세요.'],
    [401, 'UNAUTHORIZED', '로그인이 필요합니다.'],
    [403, 'FORBIDDEN', '접근 권한이 없습니다.'],
    [503, 'AI_UNAVAILABLE', 'AI 서버에 연결하지 못했습니다.'],
    [500, 'INTERNAL_ERROR', '서버 내부 오류가 발생했습니다.'],
  ])(
    '%i %s이면 조회·작업 보관 없이 실패로 두고 code·requestId·details를 화면에 넘긴다',
    async (status, code, message) => {
      const details = { fields: [{ field: 'oneLiner', reason: '200자 이하여야 합니다.' }] };
      const api: IdeaAnalysisApi = {
        submit: vi
          .fn()
          .mockRejectedValue(new ApiError({ status, code, message, requestId: 'req_9', details })),
        getJob: vi.fn(),
      };
      const hook = renderAnalysis(api);

      let outcome: unknown = 'pending';
      act(() => {
        void hook.result.current.start('매콤 닭가슴살 컵밥').then((value) => (outcome = value));
      });
      await flush();

      expect(outcome).toBeNull();
      expect(hook.result.current.state).toMatchObject({
        status: 'failed',
        error: { code, requestId: 'req_9', details },
      });
      await nextPoll();
      expect(api.getJob).not.toHaveBeenCalled();
      expect(window.localStorage.getItem(IDEA_JOB_STORAGE_KEY)).toBeNull();
    },
  );

  it('접수 요청이 연결에 실패해도 자동으로 다시 보내지 않는다(같은 소개로 작업이 둘 생기지 않게)', async () => {
    const api: IdeaAnalysisApi = {
      submit: vi.fn().mockRejectedValue(networkError()),
      getJob: vi.fn(),
    };
    const hook = renderAnalysis(api);

    await startAndAccept(hook);
    await nextPoll();

    expect(api.submit).toHaveBeenCalledTimes(1);
    expect(hook.result.current.state).toMatchObject({
      status: 'failed',
      error: { code: CLIENT_ERROR_CODES.network },
    });
  });

  it('분석 중에 다시 시작하면 이전 작업은 따르지 않고 새 작업만 보관·조회한다', async () => {
    const api: IdeaAnalysisApi = {
      submit: vi
        .fn()
        .mockResolvedValueOnce(ACCEPTED)
        .mockResolvedValueOnce({ ...ACCEPTED, jobId: 'job-2' }),
      getJob: vi.fn().mockResolvedValue(job({ jobId: 'job-2', status: 'RUNNING' })),
    };
    const hook = renderAnalysis(api);

    await startAndAccept(hook, '첫 소개');
    await startAndAccept(hook, '둘째 소개');
    await nextPoll();

    expect(api.getJob).toHaveBeenCalledTimes(1);
    expect(api.getJob).toHaveBeenCalledWith('job-2');
    expect(loadIdeaJob()).toMatchObject({ jobId: 'job-2', oneLiner: '둘째 소개' });
  });
});

describe('ROC-42 2초 조회와 상태 전이(CREATED → RUNNING → COMPLETED·FAILED)', () => {
  it('접수 직후 CREATED로 보이고, 2초가 지난 뒤 처음 조회하며, 이후 서버 상태를 따른다', async () => {
    const api = apiReturning(
      job({ status: 'CREATED' }),
      job({ status: 'RUNNING', traceId: 'run-1' }),
      job({ status: 'RUNNING', traceId: 'run-1' }),
      job({ status: 'COMPLETED', traceId: 'run-1', result: MOCK_IDEA_ANALYSIS_RESULT }),
    );
    const hook = renderAnalysis(api);

    await startAndAccept(hook);
    expect(hook.result.current.state).toEqual({ status: 'running', jobStatus: 'CREATED' });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(AI_JOB_POLL_INTERVAL_MS - 1);
    });
    expect(api.getJob).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(api.getJob).toHaveBeenCalledTimes(1);
    expect(hook.result.current.state).toEqual({ status: 'running', jobStatus: 'CREATED' });

    await nextPoll();
    expect(hook.result.current.state).toEqual({
      status: 'running',
      jobStatus: 'RUNNING',
      traceId: 'run-1',
    });
    await nextPoll();
    expect(api.getJob).toHaveBeenCalledTimes(3);
    await nextPoll();
    expect(hook.result.current.state).toMatchObject({ status: 'completed' });
    expect(api.getJob).toHaveBeenCalledTimes(4);
    expect(api.getJob).toHaveBeenCalledWith('job-1');
  });

  it.each(['WAIT_EXPIRED', 'AI_UNAVAILABLE', 'CATEGORY_UNMAPPED', 'INTERNAL_ERROR'])(
    'FAILED의 오류 code %s를 그대로 넘기고 더 조회하지 않는다',
    async (code) => {
      const api = apiReturning(
        job({ status: 'FAILED', traceId: 'run-3', error: { code, message: 'm' } }),
      );
      const hook = renderAnalysis(api);

      await startAndAccept(hook);
      await nextPoll();
      await nextPoll();

      expect(hook.result.current.state).toMatchObject({
        status: 'failed',
        error: { code, details: { traceId: 'run-3' } },
      });
      expect(api.getJob).toHaveBeenCalledTimes(1);
    },
  );

  it('COMPLETED인데 result가 없으면 보여 줄 결과가 없어 실패로 둔다', async () => {
    const api = apiReturning(job({ status: 'COMPLETED' }));
    const hook = renderAnalysis(api);

    await startAndAccept(hook);
    await nextPoll();

    expect(hook.result.current.state).toMatchObject({ status: 'failed' });
  });
});

describe('ROC-42 조회 오류(404 JOB_NOT_FOUND·403 FORBIDDEN_COMPANY)', () => {
  it.each([
    [404, 'JOB_NOT_FOUND', '작업이 없거나 보관 기간이 지났습니다.'],
    [403, 'FORBIDDEN_COMPANY', '다른 기업의 데이터에는 접근할 수 없습니다.'],
  ])(
    '%i %s이면 다시 조회하지 않고 실패로 둔 뒤 작업 보관을 지운다',
    async (status, code, message) => {
      const getJob = vi
        .fn<IdeaAnalysisApi['getJob']>()
        .mockRejectedValue(new ApiError({ status, code, message, requestId: 'req_4' }));
      const hook = renderAnalysis(apiWithGetJob(getJob));

      await startAndAccept(hook);
      expect(loadIdeaJob()?.jobId).toBe('job-1');
      await nextPoll();

      expect(hook.result.current.state).toMatchObject({
        status: 'failed',
        error: { code, requestId: 'req_4' },
      });
      expect(loadIdeaJob()).toBeNull();
      await nextPoll();
      await nextPoll();
      expect(getJob).toHaveBeenCalledTimes(1);
    },
  );

  it('응답 모양이 약속과 다르면(UNEXPECTED_RESPONSE) 다시 조회하지 않고 실패로 둔다', async () => {
    const getJob = vi
      .fn<IdeaAnalysisApi['getJob']>()
      .mockRejectedValue(
        new ApiError({ status: 200, code: CLIENT_ERROR_CODES.unexpectedResponse, message: '' }),
      );
    const hook = renderAnalysis(apiWithGetJob(getJob));

    await startAndAccept(hook);
    await nextPoll();
    await nextPoll();

    expect(getJob).toHaveBeenCalledTimes(1);
    expect(hook.result.current.state).toMatchObject({
      status: 'failed',
      error: { code: CLIENT_ERROR_CODES.unexpectedResponse },
    });
    expect(loadIdeaJob()).toBeNull();
  });
});

describe('ROC-42 조회 중 일시 오류는 기존 재시도 규칙(queryRetry)을 따른다', () => {
  it('연결이 잠깐 끊기거나 5xx여도 조회를 끝내지 않고 2초 뒤 다시 조회해 완료까지 간다', async () => {
    const getJob = vi
      .fn<IdeaAnalysisApi['getJob']>()
      .mockRejectedValueOnce(networkError())
      .mockRejectedValueOnce(serverError())
      .mockResolvedValueOnce(job({ status: 'RUNNING' }))
      .mockResolvedValueOnce(job({ status: 'COMPLETED', result: MOCK_IDEA_ANALYSIS_RESULT }));
    const hook = renderAnalysis(apiWithGetJob(getJob));

    await startAndAccept(hook);
    await nextPoll();
    expect(hook.result.current.state).toEqual({ status: 'running', jobStatus: 'CREATED' });
    await nextPoll();
    expect(hook.result.current.state).toEqual({ status: 'running', jobStatus: 'CREATED' });
    await nextPoll();
    expect(hook.result.current.state).toEqual({ status: 'running', jobStatus: 'RUNNING' });
    await nextPoll();

    expect(hook.result.current.state).toMatchObject({ status: 'completed' });
    expect(getJob).toHaveBeenCalledTimes(4);
  });

  it('연속 실패 횟수는 한 번 성공하면 처음부터 센다', async () => {
    const getJob = vi
      .fn<IdeaAnalysisApi['getJob']>()
      .mockRejectedValueOnce(networkError())
      .mockRejectedValueOnce(networkError())
      .mockResolvedValueOnce(job({ status: 'RUNNING' }))
      .mockRejectedValueOnce(networkError())
      .mockRejectedValueOnce(networkError())
      .mockResolvedValueOnce(job({ status: 'COMPLETED', result: MOCK_IDEA_ANALYSIS_RESULT }));
    const hook = renderAnalysis(apiWithGetJob(getJob));

    await startAndAccept(hook);
    for (let i = 0; i < 6; i += 1) await nextPoll();

    expect(hook.result.current.state).toMatchObject({ status: 'completed' });
  });

  it(`연속 ${MAX_QUERY_RETRIES + 1}번 실패하면 실패로 두되, 작업은 서버에서 계속될 수 있어 보관은 남긴다`, async () => {
    const getJob = vi.fn<IdeaAnalysisApi['getJob']>().mockRejectedValue(serverError());
    const hook = renderAnalysis(apiWithGetJob(getJob));

    await startAndAccept(hook);
    for (let i = 0; i < MAX_QUERY_RETRIES + 1; i += 1) await nextPoll();

    expect(getJob).toHaveBeenCalledTimes(MAX_QUERY_RETRIES + 1);
    expect(hook.result.current.state).toMatchObject({
      status: 'failed',
      error: { code: 'AI_UNAVAILABLE', requestId: 'req_5' },
    });
    expect(loadIdeaJob()?.jobId).toBe('job-1');
    await nextPoll();
    expect(getJob).toHaveBeenCalledTimes(MAX_QUERY_RETRIES + 1);
  });

  it('시간 초과는 다시 시도하지 않는다(기존 규칙: 요청마다 10초라 화면이 오래 멈춘 듯 보인다)', async () => {
    const getJob = vi.fn<IdeaAnalysisApi['getJob']>().mockRejectedValue(
      new ApiError({
        status: null,
        code: CLIENT_ERROR_CODES.network,
        message: '',
        isTimeout: true,
      }),
    );
    const hook = renderAnalysis(apiWithGetJob(getJob));

    await startAndAccept(hook);
    await nextPoll();
    await nextPoll();

    expect(getJob).toHaveBeenCalledTimes(1);
    expect(hook.result.current.state).toMatchObject({ status: 'failed' });
  });
});

describe('ROC-42 진행 중인 작업 보관(naeil.biz.ideaJob)과 새로고침 뒤 이어 가기', () => {
  it('접수하면 { jobId, oneLiner, startedAt }을 보관하고, 완료되면 지운다', async () => {
    const api = apiReturning(
      job({ status: 'RUNNING' }),
      job({ status: 'COMPLETED', result: MOCK_IDEA_ANALYSIS_RESULT }),
    );
    const hook = renderAnalysis(api);

    await startAndAccept(hook, '매콤 닭가슴살 컵밥');
    expect(loadIdeaJob()).toEqual({
      jobId: 'job-1',
      oneLiner: '매콤 닭가슴살 컵밥',
      startedAt: NOW.toISOString(),
    });
    await nextPoll();
    expect(loadIdeaJob()).not.toBeNull();
    await nextPoll();

    expect(hook.result.current.state).toMatchObject({ status: 'completed' });
    expect(loadIdeaJob()).toBeNull();
  });

  it('작업이 FAILED가 되면 보관을 지운다', async () => {
    const api = apiReturning(
      job({ status: 'FAILED', error: { code: 'WAIT_EXPIRED', message: '' } }),
    );
    const hook = renderAnalysis(api);

    await startAndAccept(hook);
    expect(loadIdeaJob()).not.toBeNull();
    await nextPoll();

    expect(loadIdeaJob()).toBeNull();
  });

  it('화면을 떠나(언마운트) 조회가 멈춰도 보관은 남아 있다', async () => {
    const api = apiReturning(job({ status: 'RUNNING' }));
    const hook = renderAnalysis(api);

    await startAndAccept(hook);
    await nextPoll();
    hook.unmount();
    await nextPoll();

    expect(api.getJob).toHaveBeenCalledTimes(1);
    expect(loadIdeaJob()?.jobId).toBe('job-1');
  });

  it('접수 응답이 화면을 떠난 뒤에 와도 보관하지 않는다(로그아웃 뒤에 키가 되살아나지 않게)', async () => {
    let accept: (value: typeof ACCEPTED) => void = () => {};
    const api: IdeaAnalysisApi = {
      submit: vi.fn().mockReturnValue(new Promise((resolve) => (accept = resolve))),
      getJob: vi.fn(),
    };
    const hook = renderAnalysis(api);

    act(() => {
      void hook.result.current.start('소개');
    });
    hook.unmount();
    await act(async () => accept(ACCEPTED));
    await nextPoll();

    expect(loadIdeaJob()).toBeNull();
    expect(api.getJob).not.toHaveBeenCalled();
  });

  it('사용자가 분석을 취소하면 조회를 멈추고 보관을 지운다', async () => {
    const api = apiReturning(job({ status: 'RUNNING' }));
    const hook = renderAnalysis(api);

    await startAndAccept(hook);
    act(() => hook.result.current.cancel());
    await nextPoll();

    expect(loadIdeaJob()).toBeNull();
    expect(hook.result.current.state).toEqual({ status: 'idle' });
    expect(api.getJob).not.toHaveBeenCalled();
  });

  it('resume은 접수 없이 보관한 jobId를 바로 조회하고(2초를 기다리지 않음) 이어서 2초마다 조회해 완료한다', async () => {
    saveIdeaJob(SAVED_JOB);
    const getJob = vi
      .fn<IdeaAnalysisApi['getJob']>()
      .mockResolvedValueOnce(job({ jobId: 'job-9', status: 'RUNNING', traceId: 'run-9' }))
      .mockResolvedValueOnce(
        job({ jobId: 'job-9', status: 'COMPLETED', result: MOCK_IDEA_ANALYSIS_RESULT }),
      );
    const api: IdeaAnalysisApi = { submit: vi.fn(), getJob };
    const hook = renderAnalysis(api);

    let outcome: unknown = 'pending';
    act(() => {
      void hook.result.current.resume(SAVED_JOB).then((value) => (outcome = value));
    });
    expect(hook.result.current.state).toEqual({ status: 'running', jobStatus: 'CREATED' });
    await flush();

    expect(api.submit).not.toHaveBeenCalled();
    expect(getJob).toHaveBeenCalledWith('job-9');
    expect(hook.result.current.state).toEqual({
      status: 'running',
      jobStatus: 'RUNNING',
      traceId: 'run-9',
    });

    await nextPoll();
    expect(outcome).toMatchObject({ oneLiner: MOCK_IDEA_ANALYSIS_RESULT.oneLiner });
    expect(hook.result.current.state).toMatchObject({ status: 'completed' });
    expect(loadIdeaJob()).toBeNull();
  });

  it('resume한 작업이 이미 만료돼 404면 실패로 두고 보관을 지운다(다시 시도할 수 있다)', async () => {
    saveIdeaJob(SAVED_JOB);
    const getJob = vi
      .fn<IdeaAnalysisApi['getJob']>()
      .mockRejectedValue(new ApiError({ status: 404, code: 'JOB_NOT_FOUND', message: '' }));
    const hook = renderAnalysis({ submit: vi.fn(), getJob });

    act(() => {
      void hook.result.current.resume(SAVED_JOB);
    });
    await flush();

    expect(hook.result.current.state).toMatchObject({
      status: 'failed',
      error: { code: 'JOB_NOT_FOUND' },
    });
    expect(loadIdeaJob()).toBeNull();
  });
});

describe('ROC-42 화면이 멈추지 않는다', () => {
  it('조회가 ApiError가 아닌 예외를 던져도 start는 던지지 않고 실패 상태로 끝난다', async () => {
    const getJob = vi.fn<IdeaAnalysisApi['getJob']>().mockRejectedValue(new TypeError('boom'));
    const hook = renderAnalysis(apiWithGetJob(getJob));

    let outcome: unknown = 'pending';
    act(() => {
      void hook.result.current.start('소개').then((value) => (outcome = value));
    });
    await flush();
    await nextPoll();

    expect(outcome).toBeNull();
    expect(hook.result.current.state).toMatchObject({
      status: 'failed',
      error: { code: CLIENT_ERROR_CODES.unknown },
    });
  });

  it('작업 보관 저장소를 쓸 수 없어도(차단·용량 초과) 분석은 끝까지 간다', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const api = apiReturning(job({ status: 'COMPLETED', result: MOCK_IDEA_ANALYSIS_RESULT }));
    const hook = renderAnalysis(api);

    await startAndAccept(hook);
    await nextPoll();

    expect(hook.result.current.state).toMatchObject({ status: 'completed' });
  });
});
