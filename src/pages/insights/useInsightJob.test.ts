import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/apiError';
import type { DashboardPeriod } from '../dashboard/dashboardTypes';
import type { InsightJob } from './insightTypes';
import { AI_JOB_POLL_INTERVAL_MS, type InsightJobApi, useInsightJob } from './useInsightJob';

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
