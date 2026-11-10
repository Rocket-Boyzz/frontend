import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/apiError';
import { MOCK_IDEA_ANALYSIS_RESULT } from './ideaAnalysisMocks';
import type { IdeaAnalysisJob } from './ideaAnalysisTypes';
import { AI_JOB_POLL_INTERVAL_MS, type IdeaAnalysisApi, useIdeaAnalysis } from './useIdeaAnalysis';

const ACCEPTED = {
  jobId: 'job-1',
  type: 'idea_analysis',
  status: 'CREATED',
  statusUrl: '/api/v1/ai-jobs/job-1',
} as const;

function job(partial: Partial<IdeaAnalysisJob>): IdeaAnalysisJob {
  return { jobId: 'job-1', type: 'idea_analysis', status: 'RUNNING', ...partial };
}

function apiReturning(...jobs: IdeaAnalysisJob[]): IdeaAnalysisApi {
  const getJob = vi.fn<IdeaAnalysisApi['getJob']>();
  jobs.forEach((next) => getJob.mockResolvedValueOnce(next));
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

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  window.localStorage.clear();
});

describe('ROC-41 1차 분석 작업 상태(ADR-013 202 + 2초 간격 조회)', () => {
  it('접수 후 2초마다 조회하고, 서버 상태(CREATED → RUNNING)대로 보이다가 완료 결과를 돌려준다', async () => {
    const api = apiReturning(
      job({ status: 'RUNNING', traceId: 'run-a1b2c3' }),
      job({ status: 'COMPLETED', result: MOCK_IDEA_ANALYSIS_RESULT }),
    );
    const { result } = renderHook(() => useIdeaAnalysis(api));

    act(() => {
      void result.current.start('매콤 닭가슴살 컵밥');
    });
    expect(result.current.state).toEqual({ status: 'running', jobStatus: 'CREATED' });
    await flush();
    expect(api.submit).toHaveBeenCalledWith('매콤 닭가슴살 컵밥');
    expect(api.getJob).not.toHaveBeenCalled();

    await nextPoll();
    expect(api.getJob).toHaveBeenCalledWith('job-1');
    expect(result.current.state).toEqual({
      status: 'running',
      jobStatus: 'RUNNING',
      traceId: 'run-a1b2c3',
    });

    await nextPoll();
    expect(result.current.state).toEqual({
      status: 'completed',
      result: MOCK_IDEA_ANALYSIS_RESULT,
    });
    await nextPoll();
    expect(api.getJob).toHaveBeenCalledTimes(2);
  });

  it('작업이 FAILED면 응답 error를 그대로 돌려준다', async () => {
    const error = { code: 'CATEGORY_UNMAPPED', message: '분류 불가' };
    const api = apiReturning(job({ status: 'FAILED', error }));
    const { result } = renderHook(() => useIdeaAnalysis(api));

    act(() => {
      void result.current.start('알 수 없는 상품');
    });
    await flush();
    await nextPoll();
    expect(result.current.state).toEqual({ status: 'failed', error });
  });

  it('ROC-197: 서버 result에는 없는 실행 ID(traceId)를 작업 응답에서 가져와 결과와 오류에 붙인다', async () => {
    const serverResult = { ...MOCK_IDEA_ANALYSIS_RESULT, traceId: undefined };
    const completed = apiReturning(
      job({ status: 'COMPLETED', traceId: 'run-from-job', result: serverResult }),
    );
    const first = renderHook(() => useIdeaAnalysis(completed));
    act(() => {
      void first.result.current.start('트러플 향을 더한 짜장 봉지라면');
    });
    await flush();
    await nextPoll();
    expect(first.result.current.state).toEqual({
      status: 'completed',
      result: { ...serverResult, traceId: 'run-from-job' },
    });

    const failed = apiReturning(
      job({
        status: 'FAILED',
        traceId: 'run-failed',
        error: { code: 'WAIT_EXPIRED', message: '시간 초과' },
      }),
    );
    const second = renderHook(() => useIdeaAnalysis(failed));
    act(() => {
      void second.result.current.start('트러플 향을 더한 짜장 봉지라면');
    });
    await flush();
    await nextPoll();
    expect(second.result.current.state).toEqual({
      status: 'failed',
      error: { code: 'WAIT_EXPIRED', message: '시간 초과', details: { traceId: 'run-failed' } },
    });
  });

  it('접수 응답 오류(예산 상한)는 조회하지 않고 바로 실패로 둔다', async () => {
    const api: IdeaAnalysisApi = {
      submit: vi.fn().mockRejectedValue(
        new ApiError({
          status: 503,
          code: 'AI_BUDGET_EXCEEDED',
          message: '이번 달 AI 사용 한도에 도달했어요.',
          requestId: 'req_1',
        }),
      ),
      getJob: vi.fn(),
    };
    const { result } = renderHook(() => useIdeaAnalysis(api));

    act(() => {
      void result.current.start('매콤 닭가슴살 컵밥');
    });
    await flush();
    expect(result.current.state).toMatchObject({
      status: 'failed',
      error: { code: 'AI_BUDGET_EXCEEDED', requestId: 'req_1' },
    });
    await nextPoll();
    expect(api.getJob).not.toHaveBeenCalled();
  });

  it('취소하면 더 조회하지 않고 처음 상태로 돌아간다', async () => {
    const api = apiReturning(job({ status: 'RUNNING' }), job({ status: 'RUNNING' }));
    const { result } = renderHook(() => useIdeaAnalysis(api));

    act(() => {
      void result.current.start('매콤 닭가슴살 컵밥');
    });
    await flush();
    await nextPoll();
    act(() => result.current.cancel());
    await nextPoll();

    expect(api.getJob).toHaveBeenCalledTimes(1);
    expect(result.current.state).toEqual({ status: 'idle' });
  });
});
