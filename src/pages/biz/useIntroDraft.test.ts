import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/apiError';
import type { IntroDraftJob, IntroDraftRequest } from './introDraftTypes';
import { AI_JOB_POLL_INTERVAL_MS, AI_JOB_POLL_TIMEOUT_MS } from '../../api/aiJobs';
import {
  INTRO_DRAFT_POLL_TIMEOUT_CODE,
  type IntroDraftApi,
  type IntroDraftOutcome,
  useIntroDraft,
} from './useIntroDraft';

const REQUEST: IntroDraftRequest = {
  name: '버터풍미 오징어채',
  categoryId: 101,
  price: 4900,
  unitLabel: '200g · 1개',
  keyFeatures: '버터 풍미',
};

const ACCEPTED = {
  jobId: 'job-9',
  type: 'intro_draft',
  status: 'CREATED',
  statusUrl: '/api/v1/ai-jobs/job-9',
} as const;

const RESULT = {
  attempts: 1,
  description: '고소한 버터풍미 오징어채.',
  productCheck: { result: 'pass', hits: [] },
  unknownNumbers: [],
} as const satisfies NonNullable<IntroDraftJob['result']>;

function job(partial: Partial<IntroDraftJob>): IntroDraftJob {
  return { jobId: 'job-9', type: 'intro_draft', status: 'RUNNING', ...partial };
}

function apiReturning(...jobs: Array<IntroDraftJob | Error>): IntroDraftApi {
  const getJob = vi.fn<IntroDraftApi['getJob']>();
  jobs.forEach((next) =>
    next instanceof Error ? getJob.mockRejectedValueOnce(next) : getJob.mockResolvedValueOnce(next),
  );
  return { submit: vi.fn().mockResolvedValue(ACCEPTED), getJob };
}

async function flush() {
  await act(async () => {});
}

async function nextPoll() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(AI_JOB_POLL_INTERVAL_MS);
  });
}

function apiError(status: number | null, code: string, message = '') {
  return new ApiError({ status, code, message });
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('ROC-262 설명 초안 작업 상태(ADR-013 202 + 2초 간격 조회)', () => {
  it('접수하면 진행 중이 되고, 2초마다 조회해 완료하면 초안과 실행 ID를 돌려준다', async () => {
    const api = apiReturning(
      job({ status: 'RUNNING' }),
      job({ status: 'COMPLETED', traceId: 'run-demo02', result: RESULT }),
    );
    const { result } = renderHook(() => useIntroDraft(api));
    let outcome: IntroDraftOutcome | null | undefined;

    act(() => {
      void result.current.start(REQUEST).then((value) => (outcome = value));
    });
    expect(result.current.state).toEqual({ status: 'running' });
    await flush();
    expect(api.submit).toHaveBeenCalledWith(REQUEST);
    expect(api.getJob).not.toHaveBeenCalled();

    await nextPoll();
    expect(api.getJob).toHaveBeenCalledWith('job-9');
    expect(result.current.state).toEqual({ status: 'running' });

    await nextPoll();
    expect(api.getJob).toHaveBeenCalledTimes(2);
    expect(result.current.state).toEqual({
      status: 'completed',
      result: { ...RESULT, traceId: 'run-demo02' },
    });
    expect(outcome).toEqual({ status: 'completed', result: { ...RESULT, traceId: 'run-demo02' } });
  });

  it('진행 중에 다시 시작해도 접수하지 않는다(중복 클릭 방지)', async () => {
    const api = apiReturning(job({ status: 'COMPLETED', result: RESULT }));
    const { result } = renderHook(() => useIntroDraft(api));

    let second: IntroDraftOutcome | null | undefined;
    act(() => {
      void result.current.start(REQUEST);
      void result.current.start(REQUEST).then((value) => (second = value));
    });
    await flush();

    expect(api.submit).toHaveBeenCalledTimes(1);
    expect(second).toBeNull();
  });

  it('작업이 FAILED면 서버 error와 실행 ID를 담아 실패로 두고, 끝난 뒤에는 다시 시작할 수 있다', async () => {
    const api = apiReturning(
      job({
        status: 'FAILED',
        traceId: 'run-demo03',
        error: { code: 'AI_UNAVAILABLE', message: 'LLM 응답 오류로 3번 시도 모두 실패했습니다.' },
      }),
      job({ status: 'COMPLETED', result: RESULT }),
    );
    const { result } = renderHook(() => useIntroDraft(api));

    act(() => {
      void result.current.start(REQUEST);
    });
    await flush();
    await nextPoll();
    expect(result.current.state).toEqual({
      status: 'failed',
      error: {
        code: 'AI_UNAVAILABLE',
        message: 'LLM 응답 오류로 3번 시도 모두 실패했습니다.',
        details: { traceId: 'run-demo03' },
      },
    });

    act(() => {
      void result.current.start(REQUEST);
    });
    await flush();
    await nextPoll();
    expect(api.submit).toHaveBeenCalledTimes(2);
    expect(result.current.state.status).toBe('completed');
  });

  it('접수 응답이 이미 FAILED여도 error는 조회로 받으므로 기다리지 않고 바로 한 번 조회한다', async () => {
    const api = apiReturning(
      job({ status: 'FAILED', error: { code: 'AI_UNAVAILABLE', message: '실패' } }),
    );
    vi.mocked(api.submit).mockResolvedValue({ ...ACCEPTED, status: 'FAILED' });
    const { result } = renderHook(() => useIntroDraft(api));

    act(() => {
      void result.current.start(REQUEST);
    });
    await flush();

    expect(api.getJob).toHaveBeenCalledTimes(1);
    expect(result.current.state).toMatchObject({
      status: 'failed',
      error: { code: 'AI_UNAVAILABLE' },
    });
  });

  it('FAILED인데 error가 없으면 기본 문구를 쓰게 비운 오류로 둔다', async () => {
    const api = apiReturning(job({ status: 'FAILED', traceId: 'run-1' }));
    const { result } = renderHook(() => useIntroDraft(api));

    act(() => {
      void result.current.start(REQUEST);
    });
    await flush();
    await nextPoll();

    expect(result.current.state).toEqual({
      status: 'failed',
      error: { code: 'UNKNOWN_ERROR', message: '', details: { traceId: 'run-1' } },
    });
  });

  it('조회가 연결 끊김·5xx로 실패하면 연속 2번까지 다시 조회하고, 그 뒤 성공하면 이어 간다', async () => {
    const api = apiReturning(
      apiError(null, 'NETWORK_ERROR'),
      apiError(503, 'AI_UNAVAILABLE', 'AI 연결 실패'),
      job({ status: 'COMPLETED', result: RESULT }),
    );
    const { result } = renderHook(() => useIntroDraft(api));

    act(() => {
      void result.current.start(REQUEST);
    });
    await flush();
    await nextPoll();
    await nextPoll();
    expect(result.current.state).toEqual({ status: 'running' });
    await nextPoll();

    expect(api.getJob).toHaveBeenCalledTimes(3);
    expect(result.current.state.status).toBe('completed');
  });

  it('연속 3번 실패하면 서버 문구(503 AI_UNAVAILABLE)를 그대로 실패로 보인다', async () => {
    const error = apiError(503, 'AI_UNAVAILABLE', 'AI 서버에 연결하지 못했습니다.');
    const api = apiReturning(error, error, error);
    const { result } = renderHook(() => useIntroDraft(api));

    act(() => {
      void result.current.start(REQUEST);
    });
    await flush();
    await nextPoll();
    await nextPoll();
    await nextPoll();

    expect(api.getJob).toHaveBeenCalledTimes(3);
    expect(result.current.state).toMatchObject({
      status: 'failed',
      error: { code: 'AI_UNAVAILABLE', message: 'AI 서버에 연결하지 못했습니다.' },
    });
  });

  it('404 JOB_NOT_FOUND 같은 4xx는 다시 조회하지 않고 바로 실패로 둔다', async () => {
    const api = apiReturning(apiError(404, 'JOB_NOT_FOUND', '작업을 찾을 수 없습니다.'));
    const { result } = renderHook(() => useIntroDraft(api));

    act(() => {
      void result.current.start(REQUEST);
    });
    await flush();
    await nextPoll();

    expect(api.getJob).toHaveBeenCalledTimes(1);
    expect(result.current.state).toMatchObject({
      status: 'failed',
      error: { code: 'JOB_NOT_FOUND', message: '작업을 찾을 수 없습니다.' },
    });
  });

  it('접수가 400 입력 오류면 칸별 서버 문구를 rejected로 돌려주고 진행 상태는 처음으로 돌린다', async () => {
    const api = apiReturning();
    vi.mocked(api.submit).mockRejectedValue(
      new ApiError({
        status: 400,
        code: 'REQUIRED_FIELD_MISSING',
        message: '필수 값이 비어 있습니다.',
        details: {
          fields: [
            { field: 'keyFeatures', reason: '핵심 특징을 입력해 주세요.' },
            { field: 'categoryId', reason: '카테고리를 선택해 주세요.' },
          ],
        },
      }),
    );
    const { result } = renderHook(() => useIntroDraft(api));
    let outcome: IntroDraftOutcome | null | undefined;

    act(() => {
      void result.current.start(REQUEST).then((value) => (outcome = value));
    });
    await flush();

    expect(outcome).toEqual({
      status: 'rejected',
      fieldErrors: {
        keyFeatures: '핵심 특징을 입력해 주세요.',
        subCategoryId: '카테고리를 선택해 주세요.',
      },
    });
    expect(result.current.state).toEqual({ status: 'idle' });
    expect(api.getJob).not.toHaveBeenCalled();
  });

  it.each([
    ['INVALID_TEST_PRICE', 'price', '테스트 가격은 100원 이상이어야 합니다.'],
    ['TOO_MANY_KEYWORDS', 'keywords', '키워드는 최대 10개까지 입력할 수 있습니다.'],
  ])('접수가 400 %s면 %s 칸에 서버 문구를 보인다', async (code, field, message) => {
    const api = apiReturning();
    vi.mocked(api.submit).mockRejectedValue(apiError(400, code, message));
    const { result } = renderHook(() => useIntroDraft(api));
    let outcome: IntroDraftOutcome | null | undefined;

    act(() => {
      void result.current.start(REQUEST).then((value) => (outcome = value));
    });
    await flush();

    expect(outcome).toEqual({ status: 'rejected', fieldErrors: { [field]: message } });
  });

  it.each([
    [401, 'UNAUTHORIZED', '로그인이 필요합니다.', '로그인이 필요합니다.'],
    [403, 'FORBIDDEN', '접근 권한이 없습니다.', '접근 권한이 없습니다.'],
    [503, 'AI_UNAVAILABLE', 'AI 서버에 연결하지 못했습니다.', 'AI 서버에 연결하지 못했습니다.'],
    [
      503,
      'AI_BUDGET_EXCEEDED',
      'AI 월 예산 상한에 도달했습니다.',
      'AI 월 예산 상한에 도달했습니다.',
    ],
    [504, 'AI_TIMEOUT', 'AI 처리 시간이 초과되었습니다.', 'AI 처리 시간이 초과되었습니다.'],
  ])('접수가 %i %s면 실패로 두고 서버 문구를 보인다', async (status, code, message, shown) => {
    const api = apiReturning();
    vi.mocked(api.submit).mockRejectedValue(apiError(status, code, message));
    const { result } = renderHook(() => useIntroDraft(api));

    act(() => {
      void result.current.start(REQUEST);
    });
    await flush();

    expect(result.current.state).toEqual({
      status: 'failed',
      error: { code, message: shown },
    });
    expect(api.getJob).not.toHaveBeenCalled();
  });

  it('ROC-262: 접수한 뒤 5분 안에 끝나지 않으면 조회를 멈추고 마지막 실행 ID와 함께 실패로 둔다', async () => {
    const getJob = vi
      .fn<IntroDraftApi['getJob']>()
      .mockResolvedValue(job({ status: 'RUNNING', traceId: 'run-slow' }));
    const api: IntroDraftApi = { submit: vi.fn().mockResolvedValue(ACCEPTED), getJob };
    const { result } = renderHook(() => useIntroDraft(api));
    let outcome: IntroDraftOutcome | null | undefined;

    act(() => {
      void result.current.start(REQUEST).then((value) => (outcome = value));
    });
    await flush();
    // 상한 직전까지는 계속 조회하고 진행 중이다.
    await act(() => vi.advanceTimersByTimeAsync(AI_JOB_POLL_TIMEOUT_MS - AI_JOB_POLL_INTERVAL_MS));
    expect(result.current.state).toEqual({ status: 'running' });
    const callsBeforeTimeout = getJob.mock.calls.length;
    expect(callsBeforeTimeout).toBeGreaterThan(1);

    await act(() => vi.advanceTimersByTimeAsync(AI_JOB_POLL_INTERVAL_MS));

    expect(result.current.state).toEqual({
      status: 'failed',
      error: {
        code: INTRO_DRAFT_POLL_TIMEOUT_CODE,
        message: '초안을 만드는 데 오래 걸리고 있어요. 잠시 후 다시 시도해 주세요.',
        details: { traceId: 'run-slow' },
      },
    });
    expect(outcome).toMatchObject({ status: 'failed' });
    // 더 이상 조회하지 않고, 다시 시도(새 접수)할 수 있다.
    await act(() => vi.advanceTimersByTimeAsync(AI_JOB_POLL_INTERVAL_MS * 5));
    expect(getJob.mock.calls.length).toBe(callsBeforeTimeout);
    act(() => {
      void result.current.start(REQUEST);
    });
    expect(result.current.state).toEqual({ status: 'running' });
    expect(api.submit).toHaveBeenCalledTimes(2);
  });

  it('ROC-262: 상한 안(5분 직전)에 완료하면 초안을 받는다', async () => {
    const getJob = vi
      .fn<IntroDraftApi['getJob']>()
      .mockResolvedValue(job({ status: 'RUNNING' }))
      .mockResolvedValueOnce(job({ status: 'RUNNING' }));
    const api: IntroDraftApi = { submit: vi.fn().mockResolvedValue(ACCEPTED), getJob };
    const { result } = renderHook(() => useIntroDraft(api));

    act(() => {
      void result.current.start(REQUEST);
    });
    await flush();
    await act(() =>
      vi.advanceTimersByTimeAsync(AI_JOB_POLL_TIMEOUT_MS - 3 * AI_JOB_POLL_INTERVAL_MS),
    );
    getJob.mockResolvedValue(job({ status: 'COMPLETED', result: RESULT }));
    await act(() => vi.advanceTimersByTimeAsync(AI_JOB_POLL_INTERVAL_MS));

    expect(result.current.state.status).toBe('completed');
  });

  it('reset하면 진행 중이던 작업의 늦은 응답을 무시하고 처음 상태로 돌아간다', async () => {
    const api = apiReturning(job({ status: 'COMPLETED', result: RESULT }));
    const { result } = renderHook(() => useIntroDraft(api));

    act(() => {
      void result.current.start(REQUEST);
    });
    await flush();
    act(() => result.current.reset());
    await nextPoll();

    expect(result.current.state).toEqual({ status: 'idle' });
    expect(api.getJob).not.toHaveBeenCalled();
  });

  it('화면을 떠나면 조회를 멈춘다', async () => {
    const api = apiReturning(job({ status: 'RUNNING' }), job({ status: 'RUNNING' }));
    const { result, unmount } = renderHook(() => useIntroDraft(api));

    act(() => {
      void result.current.start(REQUEST);
    });
    await flush();
    unmount();
    await vi.advanceTimersByTimeAsync(AI_JOB_POLL_INTERVAL_MS * 3);

    expect(api.getJob).not.toHaveBeenCalled();
  });
});
