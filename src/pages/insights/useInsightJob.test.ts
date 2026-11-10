import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/apiError';
import type { DashboardPeriod } from '../dashboard/dashboardTypes';
import type { AiJobAccepted, InsightJob } from './insightTypes';
import { insightViewOf } from './insightView';
import {
  AI_JOB_POLL_INTERVAL_MS,
  INSIGHT_POLL_TIMEOUT_CODE,
  INSIGHT_POLL_TIMEOUT_MS,
  type InsightJobApi,
  useInsightJob,
} from './useInsightJob';

const ALL: DashboardPeriod = { id: 'all', from: '2026-10-05', to: '2026-10-25' };
const LAST_WEEK: DashboardPeriod = { id: 'last-week', from: '2026-10-19', to: '2026-10-25' };

/** getJob이 차례로 돌려줄 응답. 다 쓰면 마지막 응답을 계속 돌려준다. */
function fakeApi(
  jobs: Omit<InsightJob, 'jobId'>[],
): InsightJobApi & { getJob: ReturnType<typeof vi.fn> } {
  let polls = 0;
  let accepted = 0;
  return {
    submit: vi.fn(async () => {
      accepted += 1;
      return {
        jobId: `job-${accepted}`,
        type: 'insight' as const,
        status: 'CREATED' as const,
        statusUrl: '',
      };
    }),
    getJob: vi.fn(async (jobId: string) => {
      const job = jobs[Math.min(polls, jobs.length - 1)];
      polls += 1;
      return { jobId, ...job };
    }),
  };
}

const RUNNING = { status: 'RUNNING' as const, traceId: 'run-1' };
const FAILED = {
  status: 'FAILED' as const,
  traceId: 'run-1',
  error: { code: 'AI_UNAVAILABLE', message: '실패', details: { traceId: 'run-1', attempts: 3 } },
};

/**
 * 작업을 시작하고 접수 응답까지만 처리한다. start는 조회가 끝날 때까지 이어지는 Promise라 기다리지 않는다.
 */
async function startJob(current: { start: () => Promise<void> }) {
  await act(async () => {
    void current.start();
  });
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('ROC-61 AI 인사이트 작업: 접수(202 + jobId) → 2초 간격 조회 → COMPLETED·FAILED에서 멈춤(ADR-013)', () => {
  it('접수하면 jobId로 2초마다 작업을 조회하고, 끝나면 더 조회하지 않는다', async () => {
    const api = fakeApi([RUNNING, RUNNING, FAILED]);
    const { result } = renderHook(() => useInsightJob(api, 'p1', ALL));
    expect(result.current.state).toEqual({ kind: 'idle' });

    await startJob(result.current);
    expect(api.submit).toHaveBeenCalledWith({ productId: 'p1', period: ALL });
    expect(result.current.state).toMatchObject({
      kind: 'job',
      job: { jobId: 'job-1', status: 'CREATED' },
    });
    expect(api.getJob).not.toHaveBeenCalled();

    await act(() => vi.advanceTimersByTimeAsync(AI_JOB_POLL_INTERVAL_MS));
    expect(api.getJob).toHaveBeenCalledWith('job-1');
    expect(result.current.state).toMatchObject({ job: { status: 'RUNNING', traceId: 'run-1' } });

    await act(() => vi.advanceTimersByTimeAsync(AI_JOB_POLL_INTERVAL_MS * 2));
    expect(result.current.state).toMatchObject({ job: { status: 'FAILED' } });
    expect(api.getJob).toHaveBeenCalledTimes(3);

    await act(() => vi.advanceTimersByTimeAsync(AI_JOB_POLL_INTERVAL_MS * 3));
    expect(api.getJob).toHaveBeenCalledTimes(3);
  });

  it('상품·기간마다 작업을 따로 기억한다', async () => {
    const api = fakeApi([FAILED]);
    const { result, rerender } = renderHook(({ period }) => useInsightJob(api, 'p1', period), {
      initialProps: { period: ALL },
    });
    await startJob(result.current);
    await act(() => vi.advanceTimersByTimeAsync(AI_JOB_POLL_INTERVAL_MS));
    expect(result.current.state).toMatchObject({ job: { status: 'FAILED' } });

    rerender({ period: LAST_WEEK });
    expect(result.current.state).toEqual({ kind: 'idle' });
    rerender({ period: ALL });
    expect(result.current.state).toMatchObject({ job: { status: 'FAILED' } });
  });

  it('다른 조합으로 옮겨도 진행 중이던 작업은 계속 조회되어 돌아오면 결과가 보인다', async () => {
    const api = fakeApi([RUNNING, FAILED]);
    const { result, rerender } = renderHook(({ period }) => useInsightJob(api, 'p1', period), {
      initialProps: { period: ALL },
    });
    await startJob(result.current);
    rerender({ period: LAST_WEEK });
    await act(() => vi.advanceTimersByTimeAsync(AI_JOB_POLL_INTERVAL_MS * 2));
    rerender({ period: ALL });
    expect(result.current.state).toMatchObject({ job: { status: 'FAILED' } });
  });

  it('접수가 바로 거절되면(503 AI_BUDGET_EXCEEDED 등) rejected로 보이고 조회하지 않는다', async () => {
    const api = fakeApi([RUNNING]);
    api.submit = vi.fn(async () => {
      throw new ApiError({
        status: 503,
        code: 'AI_BUDGET_EXCEEDED',
        message: '한도',
        requestId: 'req_1',
      });
    });
    const { result } = renderHook(() => useInsightJob(api, 'p1', ALL));
    await startJob(result.current);
    expect(result.current.state).toMatchObject({
      kind: 'rejected',
      error: { code: 'AI_BUDGET_EXCEEDED', requestId: 'req_1' },
    });
    await act(() => vi.advanceTimersByTimeAsync(AI_JOB_POLL_INTERVAL_MS));
    expect(api.getJob).not.toHaveBeenCalled();
  });

  it('CREATED·RUNNING이 아닌 상태(명세에 없는 상태 포함)가 오면 조회를 멈춘다', async () => {
    const api = fakeApi([RUNNING, { status: 'WAITING' as unknown as 'RUNNING', traceId: 'run-1' }]);
    const { result } = renderHook(() => useInsightJob(api, 'p1', ALL));
    await startJob(result.current);
    await act(() => vi.advanceTimersByTimeAsync(AI_JOB_POLL_INTERVAL_MS * 2));
    expect(api.getJob).toHaveBeenCalledTimes(2);
    expect(result.current.state).toMatchObject({ job: { status: 'WAITING' } });
    await act(() => vi.advanceTimersByTimeAsync(AI_JOB_POLL_INTERVAL_MS * 3));
    expect(api.getJob).toHaveBeenCalledTimes(2);
  });

  it('ROC-229 완료(COMPLETED + result)되면 그 상품·기간과 작업을 onCompleted로 알리고, 실패는 알리지 않는다', async () => {
    const result = { traceId: 'run-1' } as InsightJob['result'];
    const onCompleted = vi.fn();
    const done = fakeApi([RUNNING, { status: 'COMPLETED', traceId: 'run-1', result }]);
    const { result: hook } = renderHook(() => useInsightJob(done, 'p1', ALL, onCompleted));
    await startJob(hook.current);
    await act(() => vi.advanceTimersByTimeAsync(AI_JOB_POLL_INTERVAL_MS * 2));
    expect(onCompleted).toHaveBeenCalledOnce();
    expect(onCompleted).toHaveBeenCalledWith(
      { productId: 'p1', period: ALL },
      expect.objectContaining({ jobId: 'job-1', status: 'COMPLETED', result }),
    );

    const failedCallback = vi.fn();
    const failed = fakeApi([FAILED]);
    const { result: failedHook } = renderHook(() =>
      useInsightJob(failed, 'p1', ALL, failedCallback),
    );
    await startJob(failedHook.current);
    await act(() => vi.advanceTimersByTimeAsync(AI_JOB_POLL_INTERVAL_MS));
    expect(failedCallback).not.toHaveBeenCalled();
  });

  it('화면을 떠나면 조회를 멈춘다', async () => {
    const api = fakeApi([RUNNING]);
    const { result, unmount } = renderHook(() => useInsightJob(api, 'p1', ALL));
    await startJob(result.current);
    unmount();
    await act(() => vi.advanceTimersByTimeAsync(AI_JOB_POLL_INTERVAL_MS * 3));
    expect(api.getJob).not.toHaveBeenCalled();
  });
});

describe('ROC-62 AI 인사이트 연동: 같은 날 완료 즉시 조회·폴링 상한·조회 오류', () => {
  it('접수 응답이 이미 COMPLETED(같은 날 결과 재사용)이면 2초를 기다리지 않고 바로 작업을 조회한다', async () => {
    const result = { insight: {} } as InsightJob['result'];
    const api = fakeApi([{ status: 'COMPLETED', traceId: 'run-1', result }]);
    api.submit = vi.fn(async () => ({
      jobId: 'job-1',
      type: 'insight' as const,
      status: 'COMPLETED' as const,
      statusUrl: '',
      regenerableAt: '2026-10-26T15:00:00Z',
    }));
    const onCompleted = vi.fn();
    const { result: hook } = renderHook(() => useInsightJob(api, 'p1', ALL, onCompleted));

    await startJob(hook.current);

    expect(api.getJob).toHaveBeenCalledTimes(1);
    expect(api.getJob).toHaveBeenCalledWith('job-1');
    expect(hook.current.state).toMatchObject({ job: { status: 'COMPLETED', result } });
    expect(onCompleted).toHaveBeenCalledOnce();
    await act(() => vi.advanceTimersByTimeAsync(AI_JOB_POLL_INTERVAL_MS * 3));
    expect(api.getJob).toHaveBeenCalledTimes(1);
  });

  it('5분 안에 끝나지 않으면 조회를 멈추고 일반 실패로 보이며, 마지막으로 받은 실행 ID는 남긴다', async () => {
    const api = fakeApi([RUNNING]);
    const { result } = renderHook(() => useInsightJob(api, 'p1', ALL));
    await startJob(result.current);

    await act(() => vi.advanceTimersByTimeAsync(INSIGHT_POLL_TIMEOUT_MS - AI_JOB_POLL_INTERVAL_MS));
    expect(result.current.state).toMatchObject({ job: { status: 'RUNNING' } });

    await act(() => vi.advanceTimersByTimeAsync(AI_JOB_POLL_INTERVAL_MS));
    expect(result.current.state).toMatchObject({
      kind: 'job',
      job: {
        jobId: 'job-1',
        status: 'FAILED',
        traceId: 'run-1',
        error: { code: INSIGHT_POLL_TIMEOUT_CODE },
      },
    });
    const calls = api.getJob.mock.calls.length;
    await act(() => vi.advanceTimersByTimeAsync(AI_JOB_POLL_INTERVAL_MS * 5));
    expect(api.getJob).toHaveBeenCalledTimes(calls);
  });

  it('상한으로 멈춘 뒤 다시 시도하면 새 작업을 접수하고 상한도 새로 센다', async () => {
    const api = fakeApi([RUNNING]);
    const { result } = renderHook(() => useInsightJob(api, 'p1', ALL));
    await startJob(result.current);
    await act(() => vi.advanceTimersByTimeAsync(INSIGHT_POLL_TIMEOUT_MS));
    expect(result.current.state).toMatchObject({ job: { status: 'FAILED' } });

    await startJob(result.current);
    expect(api.submit).toHaveBeenCalledTimes(2);
    expect(result.current.state).toMatchObject({ job: { jobId: 'job-2', status: 'CREATED' } });
    await act(() => vi.advanceTimersByTimeAsync(INSIGHT_POLL_TIMEOUT_MS - AI_JOB_POLL_INTERVAL_MS));
    expect(result.current.state).toMatchObject({ job: { jobId: 'job-2', status: 'RUNNING' } });
  });

  it('조회 중 AI 연결 오류(503·504·500·연결 실패)는 작업을 바꾸지 않고 다음 조회가 다시 시도한다', async () => {
    const api = fakeApi([{ status: 'COMPLETED', traceId: 'run-1' }]);
    const errors = [
      new ApiError({ status: 503, code: 'AI_UNAVAILABLE', message: 'x' }),
      new ApiError({ status: 504, code: 'AI_TIMEOUT', message: 'x' }),
      new ApiError({ status: 500, code: 'INTERNAL_ERROR', message: 'x' }),
      new ApiError({ status: null, code: 'NETWORK_ERROR', message: '' }),
    ];
    api.getJob = vi.fn(async (jobId: string) => {
      const error = errors.shift();
      if (error) throw error;
      return { jobId, status: 'COMPLETED' as const, traceId: 'run-1' };
    });
    const { result } = renderHook(() => useInsightJob(api, 'p1', ALL));
    await startJob(result.current);

    await act(() => vi.advanceTimersByTimeAsync(AI_JOB_POLL_INTERVAL_MS * 4));
    expect(result.current.state).toMatchObject({ kind: 'job', job: { status: 'CREATED' } });
    expect(api.getJob).toHaveBeenCalledTimes(4);

    await act(() => vi.advanceTimersByTimeAsync(AI_JOB_POLL_INTERVAL_MS));
    expect(result.current.state).toMatchObject({ kind: 'job', job: { status: 'COMPLETED' } });
  });

  it('조회 오류가 계속되어도 5분 상한에서 멈추고 일반 실패로 보인다', async () => {
    const api = fakeApi([RUNNING]);
    api.getJob = vi.fn(async () => {
      throw new ApiError({ status: 503, code: 'AI_UNAVAILABLE', message: 'x' });
    });
    const { result } = renderHook(() => useInsightJob(api, 'p1', ALL));
    await startJob(result.current);

    await act(() => vi.advanceTimersByTimeAsync(INSIGHT_POLL_TIMEOUT_MS));
    expect(result.current.state).toMatchObject({
      kind: 'job',
      job: { status: 'FAILED', error: { code: INSIGHT_POLL_TIMEOUT_CODE } },
    });
  });

  it('작업이 없어졌거나(404 JOB_NOT_FOUND) 권한 오류(403)면 조회를 멈추고 서버 코드를 그대로 넘긴다', async () => {
    for (const [status, code] of [
      [404, 'JOB_NOT_FOUND'],
      [403, 'FORBIDDEN_COMPANY'],
    ] as const) {
      const api = fakeApi([RUNNING]);
      api.getJob = vi.fn(async () => {
        throw new ApiError({ status, code, message: '서버 문구', requestId: 'req_1' });
      });
      const { result } = renderHook(() => useInsightJob(api, 'p1', ALL));
      await startJob(result.current);
      await act(() => vi.advanceTimersByTimeAsync(AI_JOB_POLL_INTERVAL_MS * 3));
      expect(result.current.state).toMatchObject({ kind: 'rejected', error: { code } });
      expect(api.getJob).toHaveBeenCalledTimes(1);
    }
  });

  it('예상과 다른 완료 응답(UNEXPECTED_RESPONSE)은 다시 조회하지 않고 멈춘다', async () => {
    const api = fakeApi([RUNNING]);
    api.getJob = vi.fn(async () => {
      throw new ApiError({ status: 200, code: 'UNEXPECTED_RESPONSE', message: '' });
    });
    const { result } = renderHook(() => useInsightJob(api, 'p1', ALL));
    await startJob(result.current);
    await act(() => vi.advanceTimersByTimeAsync(AI_JOB_POLL_INTERVAL_MS * 3));
    expect(result.current.state).toMatchObject({
      kind: 'rejected',
      error: { code: 'UNEXPECTED_RESPONSE' },
    });
    expect(api.getJob).toHaveBeenCalledTimes(1);
  });

  it('접수 오류의 서버 문구(예산 상한)는 그대로 넘긴다', async () => {
    const api = fakeApi([RUNNING]);
    api.submit = vi.fn(async () => {
      throw new ApiError({
        status: 503,
        code: 'AI_BUDGET_EXCEEDED',
        message: '이번 달 AI 사용 한도에 도달했어요.',
      });
    });
    const { result } = renderHook(() => useInsightJob(api, 'p1', ALL));
    await startJob(result.current);
    expect(result.current.state).toMatchObject({
      kind: 'rejected',
      error: { code: 'AI_BUDGET_EXCEEDED', message: '이번 달 AI 사용 한도에 도달했어요.' },
    });
  });
});

describe('ROC-62 리뷰 반영: 접수가 COMPLETED여도 결과를 받기 전에는 진행 중으로 보인다', () => {
  const COMPLETED_ACCEPTED = {
    jobId: 'job-1',
    type: 'insight' as const,
    status: 'COMPLETED' as const,
    statusUrl: '',
    regenerableAt: '2026-10-26T15:00:00Z',
  };

  it('접수 COMPLETED → 즉시 조회 응답을 기다리는 동안 실패 화면이 아니라 진행 중이다', async () => {
    const api = fakeApi([RUNNING]);
    api.submit = vi.fn(async () => COMPLETED_ACCEPTED);
    api.getJob = vi.fn(() => new Promise<InsightJob>(() => {}));
    const { result } = renderHook(() => useInsightJob(api, 'p1', ALL));

    await startJob(result.current);

    expect(api.getJob).toHaveBeenCalledTimes(1);
    expect(result.current.state).toMatchObject({
      kind: 'job',
      job: { jobId: 'job-1', status: 'CREATED' },
    });
    expect(insightViewOf(result.current.state, true).kind).toBe('running');
  });

  it('즉시 조회가 5xx로 재시도 중일 때도 실패 화면이 아니라 진행 중이다', async () => {
    const api = fakeApi([RUNNING]);
    api.submit = vi.fn(async () => COMPLETED_ACCEPTED);
    api.getJob = vi.fn(async () => {
      throw new ApiError({ status: 503, code: 'AI_UNAVAILABLE', message: 'x' });
    });
    const { result } = renderHook(() => useInsightJob(api, 'p1', ALL));

    await startJob(result.current);
    await act(() => vi.advanceTimersByTimeAsync(AI_JOB_POLL_INTERVAL_MS * 3));

    expect(api.getJob).toHaveBeenCalledTimes(4);
    expect(insightViewOf(result.current.state, true).kind).toBe('running');
  });
});

describe('ROC-62 리뷰 반영: 늦게 온 응답은 onCompleted를 부르지 않는다', () => {
  it('같은 상품·기간을 다시 시작한 뒤 이전 작업의 완료 응답이 늦게 와도 기록에 넣지 않는다', async () => {
    const result = { insight: {} } as InsightJob['result'];
    let resolveFirst: (job: InsightJob) => void = () => {};
    const api = fakeApi([RUNNING]);
    api.getJob = vi.fn((jobId: string) =>
      jobId === 'job-1'
        ? new Promise<InsightJob>((resolve) => (resolveFirst = resolve))
        : Promise.resolve({ jobId, status: 'RUNNING' as const }),
    );
    const onCompleted = vi.fn();
    const { result: hook } = renderHook(() => useInsightJob(api, 'p1', ALL, onCompleted));

    await startJob(hook.current);
    await act(() => vi.advanceTimersByTimeAsync(AI_JOB_POLL_INTERVAL_MS));
    await startJob(hook.current);
    await act(async () => resolveFirst({ jobId: 'job-1', status: 'COMPLETED', result }));

    expect(onCompleted).not.toHaveBeenCalled();
    expect(hook.current.state).toMatchObject({ job: { jobId: 'job-2' } });
  });

  it('화면을 떠난 뒤 늦게 온 완료 응답도 기록에 넣지 않는다', async () => {
    const result = { insight: {} } as InsightJob['result'];
    let resolveJob: (job: InsightJob) => void = () => {};
    const api = fakeApi([RUNNING]);
    api.getJob = vi.fn(() => new Promise<InsightJob>((resolve) => (resolveJob = resolve)));
    const onCompleted = vi.fn();
    const { result: hook, unmount } = renderHook(() => useInsightJob(api, 'p1', ALL, onCompleted));

    await startJob(hook.current);
    await act(() => vi.advanceTimersByTimeAsync(AI_JOB_POLL_INTERVAL_MS));
    unmount();
    await act(async () => resolveJob({ jobId: 'job-1', status: 'COMPLETED', result }));

    expect(onCompleted).not.toHaveBeenCalled();
  });
});

describe('ROC-222 접수 응답을 받자마자 알린다(같은 날 재요청의 202 COMPLETED를 바로 잠그려고)', () => {
  it('접수 응답을 받으면 작업 조회 결과를 기다리지 않고 onAccepted로 알린다', async () => {
    const api = fakeApi([
      { status: 'COMPLETED', traceId: 'run-1', result: {} as InsightJob['result'] },
    ]);
    const accepted = {
      jobId: 'job-1',
      type: 'insight' as const,
      status: 'COMPLETED' as const,
      statusUrl: '',
      regenerableAt: '2026-10-26T15:00:00Z',
    };
    api.submit = vi.fn(async () => accepted);
    // 알리는 시점에 작업 조회는 아직 시작되지 않았다.
    const calledGetJobs: number[] = [];
    const onAccepted = vi.fn(() => calledGetJobs.push(api.getJob.mock.calls.length));
    const { result } = renderHook(() => useInsightJob(api, 'p1', ALL, undefined, onAccepted));

    await startJob(result.current);

    expect(onAccepted).toHaveBeenCalledOnce();
    expect(onAccepted).toHaveBeenCalledWith({ productId: 'p1', period: ALL }, accepted);
    expect(calledGetJobs).toEqual([0]);
  });

  it('새로 만드는 접수(CREATED)도 알리고, 접수가 거절되면 알리지 않는다', async () => {
    const api = fakeApi([RUNNING]);
    const onAccepted = vi.fn();
    const { result } = renderHook(() => useInsightJob(api, 'p1', ALL, undefined, onAccepted));
    await startJob(result.current);
    expect(onAccepted).toHaveBeenCalledWith(
      { productId: 'p1', period: ALL },
      expect.objectContaining({ jobId: 'job-1', status: 'CREATED' }),
    );

    const rejected = fakeApi([RUNNING]);
    rejected.submit = vi.fn(async () => {
      throw new ApiError({ status: 503, code: 'AI_BUDGET_EXCEEDED', message: '한도' });
    });
    const onRejectedAccepted = vi.fn();
    const { result: second } = renderHook(() =>
      useInsightJob(rejected, 'p1', ALL, undefined, onRejectedAccepted),
    );
    await startJob(second.current);
    expect(onRejectedAccepted).not.toHaveBeenCalled();
  });

  it('화면을 떠난 뒤에 온 접수 응답은 알리지 않는다', async () => {
    let resolveSubmit: (value: Awaited<ReturnType<InsightJobApi['submit']>>) => void = () => {};
    const api = fakeApi([RUNNING]);
    api.submit = vi.fn(() => new Promise<AiJobAccepted>((resolve) => (resolveSubmit = resolve)));
    const onAccepted = vi.fn();
    const { result, unmount } = renderHook(() =>
      useInsightJob(api, 'p1', ALL, undefined, onAccepted),
    );
    await startJob(result.current);
    unmount();
    await act(async () => {
      resolveSubmit({ jobId: 'job-1', type: 'insight', status: 'COMPLETED', statusUrl: '' });
    });
    expect(onAccepted).not.toHaveBeenCalled();
  });
});

describe('ROC-64 끝난 작업을 onSettled로 알린다(실패 후 다시 시도 대기를 걸려고)', () => {
  // TC 시나리오 없음: ROC-64 — 실패한 생성 뒤 다시 시도는 30초 동안 막힌다(qa 시나리오 추가 요청).
  const TARGET = { productId: 'p1', period: ALL };

  function renderSettled(api: InsightJobApi) {
    const onSettled = vi.fn();
    const { result, unmount } = renderHook(() =>
      useInsightJob(api, 'p1', ALL, undefined, undefined, onSettled),
    );
    return { result, onSettled, unmount };
  }

  it('작업이 FAILED로 끝나면 그 상품·기간과 실패 상태를 알린다. 진행 중에는 알리지 않는다', async () => {
    const api = fakeApi([RUNNING, FAILED]);
    const { result, onSettled } = renderSettled(api);
    await startJob(result.current);
    await act(() => vi.advanceTimersByTimeAsync(AI_JOB_POLL_INTERVAL_MS));
    expect(onSettled).not.toHaveBeenCalled();

    await act(() => vi.advanceTimersByTimeAsync(AI_JOB_POLL_INTERVAL_MS));
    expect(onSettled).toHaveBeenCalledOnce();
    expect(onSettled).toHaveBeenCalledWith(TARGET, expect.objectContaining({ kind: 'job' }));
    expect(onSettled.mock.calls[0][1]).toEqual(result.current.state);
  });

  it('접수가 거절돼도(429·5xx·연결 실패) 알린다', async () => {
    const api = fakeApi([RUNNING]);
    api.submit = vi.fn(async () => {
      throw new ApiError({ status: 429, code: 'RATE_LIMITED', message: '요청이 많아요.' });
    });
    const { result, onSettled } = renderSettled(api);
    await startJob(result.current);
    expect(onSettled).toHaveBeenCalledWith(TARGET, expect.objectContaining({ kind: 'rejected' }));
  });

  it('폴링 상한(5분)으로 멈출 때도 알린다', async () => {
    const api = fakeApi([RUNNING]);
    const { result, onSettled } = renderSettled(api);
    await startJob(result.current);
    await act(() => vi.advanceTimersByTimeAsync(INSIGHT_POLL_TIMEOUT_MS + AI_JOB_POLL_INTERVAL_MS));
    expect(onSettled).toHaveBeenCalledOnce();
    expect(onSettled.mock.calls[0][1]).toMatchObject({
      kind: 'job',
      job: { status: 'FAILED', error: { code: INSIGHT_POLL_TIMEOUT_CODE } },
    });
  });

  it('화면을 떠난 뒤 늦게 온 결과는 알리지 않는다', async () => {
    const api = fakeApi([RUNNING, FAILED]);
    const { result, onSettled, unmount } = renderSettled(api);
    await startJob(result.current);
    unmount();
    await act(() => vi.advanceTimersByTimeAsync(AI_JOB_POLL_INTERVAL_MS * 3));
    expect(onSettled).not.toHaveBeenCalled();
  });
});
