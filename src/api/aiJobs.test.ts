import { describe, expect, it, vi } from 'vitest';
import {
  AI_JOB_POLL_TIMEOUT_MS,
  aiJobPath,
  isAiJobStatus,
  isPollDeadlineReached,
  readAiJobError,
  startPollDeadline,
  toAiJobError,
  withTraceId,
} from './aiJobs';
import { ApiError, RETRY_LATER_MESSAGE } from './apiError';

describe('ROC-262 AI 작업 공통 규칙', () => {
  it('작업 조회 경로는 jobId를 인코딩한다', () => {
    expect(aiJobPath('job/1')).toBe('/ai-jobs/job%2F1');
  });

  it.each(['CREATED', 'RUNNING', 'COMPLETED', 'FAILED'])('%s는 아는 작업 상태다', (status) => {
    expect(isAiJobStatus(status)).toBe(true);
  });

  it.each(['WAITING', '', 1, null])('%s는 모르는 상태다', (status) => {
    expect(isAiJobStatus(status)).toBe(false);
  });

  it('실패한 작업의 error는 code가 있어야 읽고, 문자열이 아닌 traceId는 버린다', () => {
    expect(readAiJobError({ message: '실패' })).toBeUndefined();
    expect(
      readAiJobError({
        code: 'AI_UNAVAILABLE',
        message: '실패',
        requestId: 'req_1',
        details: { traceId: 7, attempts: 3 },
      }),
    ).toEqual({
      code: 'AI_UNAVAILABLE',
      message: '실패',
      requestId: 'req_1',
      details: { attempts: 3 },
    });
  });

  it('작업 응답의 traceId는 오류에 실행 ID가 없을 때만 붙인다', () => {
    const error = { code: 'AI_UNAVAILABLE', message: '' };
    expect(withTraceId(error, 'run-1').details?.traceId).toBe('run-1');
    expect(withTraceId({ ...error, details: { traceId: 'run-0' } }, 'run-1').details?.traceId).toBe(
      'run-0',
    );
    expect(withTraceId(error, undefined)).toBe(error);
  });

  it('5xx는 다시 시도 문구를 쓰되, 지정한 코드는 서버 문구를 그대로 쓴다', () => {
    const apiError = new ApiError({ status: 503, code: 'AI_UNAVAILABLE', message: 'AI 연결 실패' });

    expect(toAiJobError(apiError).message).toBe(RETRY_LATER_MESSAGE);
    expect(toAiJobError(apiError, new Set(['AI_UNAVAILABLE'])).message).toBe('AI 연결 실패');
  });

  it('ROC-262: 폴링 상한은 5분이고, 마감 시각이 되면 상한에 닿은 것으로 본다', () => {
    vi.useFakeTimers();
    try {
      expect(AI_JOB_POLL_TIMEOUT_MS).toBe(5 * 60 * 1000);
      const deadline = startPollDeadline();
      vi.advanceTimersByTime(AI_JOB_POLL_TIMEOUT_MS - 1);
      expect(isPollDeadlineReached(deadline)).toBe(false);
      vi.advanceTimersByTime(1);
      expect(isPollDeadlineReached(deadline)).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});
