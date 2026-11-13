import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AI_JOB_POLL_INTERVAL_MS, AI_JOB_POLL_TIMEOUT_MS } from '../../api/aiJobs';
import { ApiError } from '../../api/apiError';
import { imageInputSignature } from './imageGenerationForm';
import { IMAGE_GENERATION_POLL_TIMEOUT_CODE } from './imageGenerationText';
import type { ImageGenerationJob, ImageGenerationRequest } from './imageGenerationTypes';
import {
  type ImageGenerationApi,
  type ImageGenerationOutcome,
  isImageInputUnchanged,
  useImageGeneration,
} from './useImageGeneration';

const REQUEST: ImageGenerationRequest = {
  generationGroupId: '3f2b6c1e-0000-4000-8000-000000000001',
  name: '버터풍미 오징어채',
  categoryId: 101,
  keyFeatures: '버터 풍미',
};
const CHANGED_REQUEST: ImageGenerationRequest = { ...REQUEST, keyFeatures: '매콤한 트러플 소스' };

const ACCEPTED = {
  jobId: 'job-img-1',
  type: 'image_draft',
  status: 'CREATED',
  statusUrl: '/api/v1/ai-jobs/job-img-1',
  attemptNo: 1,
  remainingRetries: 2,
} as const;

const RESULT = {
  image: { id: 'img-1', url: 'https://cdn.example/img-1.webp', mimeType: 'image/webp' },
  attemptNo: 1,
  remainingRetries: 2,
} as const satisfies NonNullable<ImageGenerationJob['result']>;

function job(partial: Partial<ImageGenerationJob>): ImageGenerationJob {
  return { jobId: 'job-img-1', type: 'image_draft', status: 'RUNNING', ...partial };
}

function apiReturning(...jobs: Array<ImageGenerationJob | Error>): ImageGenerationApi {
  const getJob = vi.fn<ImageGenerationApi['getJob']>();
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

describe('ROC-306 대표 이미지 생성 작업 상태(ADR-013 202 + 2초 간격 조회)', () => {
  it('접수하면 진행 중이 되고, 2초마다 조회해 완료하면 결과 카드용 결과를 둔다', async () => {
    const api = apiReturning(
      job({ status: 'RUNNING' }),
      job({ status: 'COMPLETED', result: RESULT }),
    );
    const { result } = renderHook(() => useImageGeneration(api));
    let outcome: ImageGenerationOutcome | null | undefined;

    act(() => {
      void result.current.start(REQUEST).then((value) => (outcome = value));
    });
    expect(result.current.state.isRunning).toBe(true);
    await flush();
    expect(api.submit).toHaveBeenCalledWith(REQUEST);
    expect(api.getJob).not.toHaveBeenCalled();

    await nextPoll();
    expect(api.getJob).toHaveBeenCalledWith('job-img-1');
    expect(result.current.state.isRunning).toBe(true);

    await nextPoll();
    expect(api.getJob).toHaveBeenCalledTimes(2);
    expect(result.current.state.isRunning).toBe(false);
    expect(result.current.state.candidate).toEqual(RESULT);
    expect(result.current.state.lastCompleted).toEqual({
      signature: imageInputSignature(REQUEST),
      attemptNo: 1,
      remainingRetries: 2,
    });
    expect(outcome).toEqual({ status: 'completed', result: RESULT });
  });

  it('진행 중에 다시 시작해도 접수하지 않는다(중복 클릭 방지)', async () => {
    const api = apiReturning(job({ status: 'COMPLETED', result: RESULT }));
    const { result } = renderHook(() => useImageGeneration(api));

    let second: ImageGenerationOutcome | null | undefined;
    act(() => {
      void result.current.start(REQUEST);
      void result.current.start(REQUEST).then((value) => (second = value));
    });
    await flush();

    expect(api.submit).toHaveBeenCalledTimes(1);
    expect(second).toBeNull();
  });

  it('접수 응답이 이미 끝난 상태면 2초를 기다리지 않고 바로 한 번 조회한다', async () => {
    const api = apiReturning(
      job({ status: 'FAILED', error: { code: 'UPLOAD_FAILED', message: '' } }),
    );
    vi.mocked(api.submit).mockResolvedValue({ ...ACCEPTED, status: 'FAILED' });
    const { result } = renderHook(() => useImageGeneration(api));

    act(() => {
      void result.current.start(REQUEST);
    });
    await flush();

    expect(api.getJob).toHaveBeenCalledTimes(1);
    expect(result.current.state.failure?.kind).toBe('failed');
  });

  it('작업이 FAILED로 끝나면 실패로 두고 이전 결과는 남긴다', async () => {
    const api = apiReturning(
      job({ status: 'COMPLETED', result: RESULT }),
      job({
        status: 'FAILED',
        traceId: 'run-img-2',
        error: { code: 'IMAGE_GENERATION_FAILED', message: '이미지를 만들지 못했습니다.' },
      }),
    );
    const { result } = renderHook(() => useImageGeneration(api));
    act(() => {
      void result.current.start(REQUEST);
    });
    await flush();
    await nextPoll();

    act(() => {
      void result.current.start(CHANGED_REQUEST);
    });
    await flush();
    await nextPoll();

    expect(result.current.state.failure).toEqual({
      kind: 'failed',
      error: {
        code: 'IMAGE_GENERATION_FAILED',
        message: '이미지를 만들지 못했습니다.',
        details: { traceId: 'run-img-2' },
      },
    });
    expect(result.current.state.candidate).toEqual(RESULT);
    expect(result.current.state.isRunning).toBe(false);
  });

  it.each([
    ['IMAGE_GENERATION_LIMIT', 409, 'limit'],
    ['IMAGE_GENERATION_IN_PROGRESS', 409, 'in-progress'],
    ['IMAGE_GENERATION_DAILY_LIMIT', 429, 'daily-limit'],
    ['AI_BUDGET_EXCEEDED', 503, 'budget'],
    ['AI_UNAVAILABLE', 503, 'unavailable'],
    ['INVALID_INPUT', 400, 'failed'],
  ])(
    '접수가 %s(%i)로 거절되면 %s 오류로 두고 작업 조회는 하지 않는다',
    async (code, status, kind) => {
      const api = apiReturning();
      vi.mocked(api.submit).mockRejectedValue(apiError(status, code, '서버 문구'));
      const { result } = renderHook(() => useImageGeneration(api));

      act(() => {
        void result.current.start(REQUEST);
      });
      await flush();

      expect(api.getJob).not.toHaveBeenCalled();
      expect(result.current.state.isRunning).toBe(false);
      expect(result.current.state.failure).toMatchObject({ kind, error: { code } });
    },
  );

  it('409 IMAGE_GENERATION_LIMIT이면 남은 횟수를 0으로 맞춘다', async () => {
    const api = apiReturning(job({ status: 'COMPLETED', result: RESULT }));
    const { result } = renderHook(() => useImageGeneration(api));
    act(() => {
      void result.current.start(REQUEST);
    });
    await flush();
    await nextPoll();

    vi.mocked(api.submit).mockRejectedValue(apiError(409, 'IMAGE_GENERATION_LIMIT'));
    act(() => {
      void result.current.start(CHANGED_REQUEST);
    });
    await flush();

    expect(result.current.state.lastCompleted?.remainingRetries).toBe(0);
    expect(result.current.state.failure?.kind).toBe('limit');
  });

  it('직전 완료 생성과 입력이 같으면 접수하지 않고 unchanged로 알린다', async () => {
    const api = apiReturning(job({ status: 'COMPLETED', result: RESULT }));
    const { result } = renderHook(() => useImageGeneration(api));
    act(() => {
      void result.current.start(REQUEST);
    });
    await flush();
    await nextPoll();

    let outcome: ImageGenerationOutcome | null | undefined;
    act(() => {
      void result.current.start(REQUEST).then((value) => (outcome = value));
    });
    await flush();

    expect(api.submit).toHaveBeenCalledTimes(1);
    expect(outcome).toMatchObject({ status: 'failed', failure: { kind: 'unchanged' } });
    expect(isImageInputUnchanged(result.current.state, imageInputSignature(REQUEST))).toBe(true);
    expect(isImageInputUnchanged(result.current.state, imageInputSignature(CHANGED_REQUEST))).toBe(
      false,
    );
  });

  it('서버가 409 IMAGE_INPUT_UNCHANGED로 막은 입력은 같은 입력으로 다시 보내지 않는다', async () => {
    const api = apiReturning();
    vi.mocked(api.submit).mockRejectedValue(apiError(409, 'IMAGE_INPUT_UNCHANGED'));
    const { result } = renderHook(() => useImageGeneration(api));

    act(() => {
      void result.current.start(REQUEST);
    });
    await flush();
    act(() => {
      void result.current.start(REQUEST);
    });
    await flush();

    expect(api.submit).toHaveBeenCalledTimes(1);
    expect(isImageInputUnchanged(result.current.state, imageInputSignature(REQUEST))).toBe(true);
  });

  it('같은 입력이라는 서버 응답은 다른 입력으로 생성에 성공하면 잊는다(입력을 되돌리면 다시 만들 수 있다)', async () => {
    const api = apiReturning(job({ status: 'COMPLETED', result: RESULT }));
    vi.mocked(api.submit).mockRejectedValueOnce(apiError(409, 'IMAGE_INPUT_UNCHANGED'));
    const { result } = renderHook(() => useImageGeneration(api));

    // 새로고침 뒤 입력 A로 409를 받고, 입력 B로 생성에 성공한다.
    act(() => {
      void result.current.start(REQUEST);
    });
    await flush();
    vi.mocked(api.submit).mockResolvedValue(ACCEPTED);
    act(() => {
      void result.current.start(CHANGED_REQUEST);
    });
    await flush();
    await nextPoll();
    expect(result.current.state.unchangedSignature).toBeUndefined();

    // 입력을 A로 되돌리면 서버는 허용하므로 화면도 막지 않는다.
    expect(isImageInputUnchanged(result.current.state, imageInputSignature(REQUEST))).toBe(false);
    vi.mocked(api.getJob).mockResolvedValue(job({ status: 'RUNNING' }));
    act(() => {
      void result.current.start(REQUEST);
    });
    await flush();
    expect(api.submit).toHaveBeenCalledTimes(3);
  });

  it('남은 횟수가 0이면 같은 입력이어도 횟수 소진으로 알리고 접수하지 않는다', async () => {
    const api = apiReturning(
      job({ status: 'COMPLETED', result: { ...RESULT, attemptNo: 3, remainingRetries: 0 } }),
    );
    const { result } = renderHook(() => useImageGeneration(api));
    act(() => {
      void result.current.start(REQUEST);
    });
    await flush();
    await nextPoll();

    let outcome: ImageGenerationOutcome | null | undefined;
    act(() => {
      void result.current.start(REQUEST).then((value) => (outcome = value));
    });
    await flush();
    let changedOutcome: ImageGenerationOutcome | null | undefined;
    act(() => {
      void result.current.start(CHANGED_REQUEST).then((value) => (changedOutcome = value));
    });
    await flush();

    expect(api.submit).toHaveBeenCalledTimes(1);
    expect(outcome).toMatchObject({ status: 'failed', failure: { kind: 'limit' } });
    expect(changedOutcome).toMatchObject({ status: 'failed', failure: { kind: 'limit' } });
    expect(result.current.state.failure?.kind).toBe('limit');
  });

  it('적용하면 결과 카드는 닫고 마지막 완료 생성은 남긴다', async () => {
    const api = apiReturning(job({ status: 'COMPLETED', result: RESULT }));
    const { result } = renderHook(() => useImageGeneration(api));
    act(() => {
      void result.current.start(REQUEST);
    });
    await flush();
    await nextPoll();

    act(() => result.current.dismissCandidate());

    expect(result.current.state.candidate).toBeUndefined();
    expect(result.current.state.lastCompleted?.remainingRetries).toBe(2);
  });

  it('조회가 연결 실패로 끊겨도 기존 재시도 규칙에 따라 다시 조회한다', async () => {
    const api = apiReturning(
      apiError(null, 'NETWORK_ERROR'),
      job({ status: 'COMPLETED', result: RESULT }),
    );
    const { result } = renderHook(() => useImageGeneration(api));
    act(() => {
      void result.current.start(REQUEST);
    });
    await flush();
    await nextPoll();
    await nextPoll();

    expect(api.getJob).toHaveBeenCalledTimes(2);
    expect(result.current.state.candidate).toEqual(RESULT);
  });

  it('접수한 뒤 5분 안에 끝나지 않으면 조회를 멈추고 실패로 둔다', async () => {
    const api: ImageGenerationApi = {
      submit: vi.fn().mockResolvedValue(ACCEPTED),
      getJob: vi.fn().mockResolvedValue(job({ status: 'RUNNING', traceId: 'run-img-3' })),
    };
    const { result } = renderHook(() => useImageGeneration(api));
    act(() => {
      void result.current.start(REQUEST);
    });
    await flush();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(AI_JOB_POLL_TIMEOUT_MS + AI_JOB_POLL_INTERVAL_MS);
    });

    expect(result.current.state.isRunning).toBe(false);
    expect(result.current.state.failure).toMatchObject({
      kind: 'failed',
      error: { code: IMAGE_GENERATION_POLL_TIMEOUT_CODE, details: { traceId: 'run-img-3' } },
    });
  });

  it('reset하면 진행 중이던 작업의 늦은 응답을 무시하고 처음 상태로 돌아간다', async () => {
    const api = apiReturning(
      job({ status: 'RUNNING' }),
      job({ status: 'COMPLETED', result: RESULT }),
    );
    const { result } = renderHook(() => useImageGeneration(api));
    act(() => {
      void result.current.start(REQUEST);
    });
    await flush();

    act(() => result.current.reset());
    await nextPoll();
    await nextPoll();

    expect(result.current.state).toEqual({ isRunning: false });
  });

  it('화면을 떠나면 조회를 멈춘다', async () => {
    const api = apiReturning(job({ status: 'RUNNING' }), job({ status: 'RUNNING' }));
    const { result, unmount } = renderHook(() => useImageGeneration(api));
    act(() => {
      void result.current.start(REQUEST);
    });
    await flush();
    await nextPoll();
    expect(api.getJob).toHaveBeenCalledTimes(1);

    unmount();
    await nextPoll();
    await nextPoll();

    expect(api.getJob).toHaveBeenCalledTimes(1);
  });
});
