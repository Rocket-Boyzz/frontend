import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AI_JOB_POLL_INTERVAL_MS,
  isPollDeadlineReached,
  startPollDeadline,
  toAiJobError,
  UNKNOWN_JOB_ERROR,
  withTraceId,
} from '../../api/aiJobs';
import { toApiError } from '../../api/apiError';
import { shouldRetryQuery } from '../../api/queryRetry';
import { imageInputSignature } from './imageGenerationForm';
import {
  IMAGE_GENERATION_POLL_TIMEOUT_CODE,
  IMAGE_SERVER_MESSAGE_CODES,
  type ImageGenerationErrorKind,
  imageGenerationErrorKind,
} from './imageGenerationText';
import type {
  ImageGenerationAccepted,
  ImageGenerationJob,
  ImageGenerationJobResult,
  ImageGenerationRequest,
} from './imageGenerationTypes';
import type { AiJobError } from './ideaAnalysisTypes';

/** 대표 이미지 생성 접수·작업 조회. 운영은 src/api/imageGenerations.ts(imageGenerationApi), 테스트는 목을 넣는다. */
export interface ImageGenerationApi {
  submit: (request: ImageGenerationRequest) => Promise<ImageGenerationAccepted>;
  getJob: (jobId: string) => Promise<ImageGenerationJob>;
}

/** 마지막으로 끝난 생성. 다시 만들기 막힘(같은 입력)과 남은 횟수를 정하는 데 쓴다. */
export interface CompletedImageGeneration {
  /** 만들 때 입력의 비교값(imageInputSignature). */
  signature: string;
  attemptNo: number;
  remainingRetries: number;
}

export interface ImageGenerationFailure {
  kind: ImageGenerationErrorKind;
  error: AiJobError;
}

export interface ImageGenerationState {
  isRunning: boolean;
  /** 적용 전 결과(결과 카드). 다시 만드는 중에도 남겨, 실패하면 이전 결과를 계속 쓸 수 있다. */
  candidate?: ImageGenerationJobResult;
  lastCompleted?: CompletedImageGeneration;
  /** 서버가 같은 입력이라고 막은 입력의 비교값. 화면이 모르는 완료 생성(새로고침 전)이 있을 때를 위해 둔다. */
  unchangedSignature?: string;
  failure?: ImageGenerationFailure;
}

/** start가 돌려주는 결과. null이면 이미 진행 중이거나 화면을 떠나 무시한 요청이다. */
export type ImageGenerationOutcome =
  | { status: 'completed'; result: ImageGenerationJobResult }
  | { status: 'failed'; failure: ImageGenerationFailure };

const IMAGE_GENERATION_POLL_TIMEOUT_MESSAGE =
  '이미지를 만드는 데 오래 걸리고 있어요. 잠시 후 다시 시도해 주세요.';

const IDLE: ImageGenerationState = { isRunning: false };

/**
 * 지금 입력이 직전에 완료한 생성(또는 서버가 같다고 막은 입력)과 같은지. 같으면 다시 만들 수 없다.
 * 입력을 고치면 값이 바뀌어 바로 풀린다(현재 입력에서 계산하므로 상태로 따로 두지 않는다).
 */
export function isImageInputUnchanged(state: ImageGenerationState, signature: string): boolean {
  return state.lastCompleted?.signature === signature || state.unchangedSignature === signature;
}

/**
 * 대표 이미지 생성 작업 흐름(ADR-013): 접수(202 + jobId) → 2초마다 작업 조회 → COMPLETED·FAILED에서 멈춘다.
 * 설명 초안(useIntroDraft)과 같은 규칙이다.
 * - 조회 오류는 기존 재시도 규칙(queryRetry)을 따른다. 접수한 뒤 5분 안에 끝나지 않으면 조회를 멈추고 실패로 둔다.
 * - 접수는 자동으로 다시 보내지 않는다. 진행 중 start는 무시한다(null). 화면을 떠나거나 reset하면 이전 작업의 늦은 응답은 무시한다.
 * - 직전 완료 생성과 입력이 같으면 요청하지 않고 unchanged로 알린다(서버도 409 IMAGE_INPUT_UNCHANGED로 막는다).
 * - 결과·횟수는 서버가 그룹 단위로 세므로 화면은 보여 주는 값만 들고 있는다. 새로고침하면 사라지고, 다음 요청의 응답으로 다시 알게 된다.
 */
export function useImageGeneration(
  api: ImageGenerationApi,
  /** 처음 상태. 화면 상태 미리보기(src/pages/dev)가 결과·오류가 보이는 상태로 시작할 때만 넘긴다. */
  initialState: ImageGenerationState = IDLE,
) {
  const [state, setState] = useState<ImageGenerationState>(initialState);
  const runIdRef = useRef(0);
  const isRunningRef = useRef(false);
  // start가 읽는 마지막 완료 생성. 같은 렌더 안의 호출에서도 최신 값을 보게 ref에 둔다.
  const lastCompletedRef = useRef<CompletedImageGeneration | undefined>(initialState.lastCompleted);
  const unchangedSignatureRef = useRef<string | undefined>(initialState.unchangedSignature);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finishWaitRef = useRef<(() => void) | null>(null);

  const stopWaiting = useCallback(() => {
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    timerRef.current = null;
    const finish = finishWaitRef.current;
    finishWaitRef.current = null;
    finish?.();
  }, []);

  useEffect(() => {
    const runId = runIdRef;
    return () => {
      runId.current += 1;
      stopWaiting();
    };
  }, [stopWaiting]);

  const waitForNextPoll = useCallback(
    () =>
      new Promise<void>((resolve) => {
        finishWaitRef.current = resolve;
        timerRef.current = setTimeout(() => {
          timerRef.current = null;
          finishWaitRef.current = null;
          resolve();
        }, AI_JOB_POLL_INTERVAL_MS);
      }),
    [],
  );

  const start = useCallback(
    async (request: ImageGenerationRequest): Promise<ImageGenerationOutcome | null> => {
      // 같은 렌더 안의 연속 클릭은 state가 바뀌기 전이라 ref로 막는다.
      if (isRunningRef.current) return null;
      const signature = imageInputSignature(request);

      // 그룹 횟수를 다 썼으면 입력이 같든 다르든 서버가 409 IMAGE_GENERATION_LIMIT으로 막는다. 같은 입력 안내보다 먼저 알린다.
      const completed = lastCompletedRef.current;
      if (completed && completed.remainingRetries <= 0) {
        const failure: ImageGenerationFailure = {
          kind: 'limit',
          error: { code: 'IMAGE_GENERATION_LIMIT', message: '' },
        };
        setState((previous) => ({ ...previous, failure }));
        return { status: 'failed', failure };
      }
      if (completed?.signature === signature || unchangedSignatureRef.current === signature) {
        const failure: ImageGenerationFailure = {
          kind: 'unchanged',
          error: { code: 'IMAGE_INPUT_UNCHANGED', message: '' },
        };
        setState((previous) => ({ ...previous, failure }));
        return { status: 'failed', failure };
      }

      isRunningRef.current = true;
      const runId = ++runIdRef.current;
      const isStale = () => runId !== runIdRef.current;
      const fail = (error: AiJobError): ImageGenerationOutcome => {
        const kind = imageGenerationErrorKind(error.code);
        const failure: ImageGenerationFailure = { kind, error };
        if (kind === 'unchanged') unchangedSignatureRef.current = signature;
        if (!isStale()) {
          setState((previous) => ({
            ...previous,
            isRunning: false,
            unchangedSignature: unchangedSignatureRef.current,
            // 그룹 횟수를 다 썼다는 응답이면 남은 횟수도 0으로 맞춘다.
            lastCompleted:
              kind === 'limit' && previous.lastCompleted
                ? { ...previous.lastCompleted, remainingRetries: 0 }
                : previous.lastCompleted,
            failure,
          }));
          if (kind === 'limit' && lastCompletedRef.current) {
            lastCompletedRef.current = { ...lastCompletedRef.current, remainingRetries: 0 };
          }
        }
        return { status: 'failed', failure };
      };

      try {
        setState((previous) => ({ ...previous, isRunning: true, failure: undefined }));
        let accepted: ImageGenerationAccepted;
        try {
          accepted = await api.submit(request);
        } catch (error) {
          return fail(toAiJobError(error, IMAGE_SERVER_MESSAGE_CODES));
        }

        const deadline = startPollDeadline();
        let lastTraceId: string | undefined;
        let isFirstPoll = accepted.status === 'COMPLETED' || accepted.status === 'FAILED';
        let consecutiveFailures = 0;
        for (;;) {
          if (isStale()) return null;
          if (!isFirstPoll) await waitForNextPoll();
          isFirstPoll = false;
          if (isStale()) return null;
          if (isPollDeadlineReached(deadline)) {
            return fail({
              code: IMAGE_GENERATION_POLL_TIMEOUT_CODE,
              message: IMAGE_GENERATION_POLL_TIMEOUT_MESSAGE,
              ...(lastTraceId && { details: { traceId: lastTraceId } }),
            });
          }

          let job: ImageGenerationJob;
          try {
            job = await api.getJob(accepted.jobId);
          } catch (error) {
            if (isStale()) return null;
            const apiError = toApiError(error);
            if (shouldRetryQuery(consecutiveFailures, apiError)) {
              consecutiveFailures += 1;
              continue;
            }
            return fail(toAiJobError(apiError, IMAGE_SERVER_MESSAGE_CODES));
          }
          if (isStale()) return null;
          consecutiveFailures = 0;
          if (job.traceId) lastTraceId = job.traceId;

          if (job.status === 'COMPLETED' && job.result) {
            const { result } = job;
            const nowCompleted: CompletedImageGeneration = {
              signature,
              attemptNo: result.attemptNo,
              remainingRetries: result.remainingRetries,
            };
            lastCompletedRef.current = nowCompleted;
            // 서버가 같은 입력이라고 막았던 입력은 이 생성이 끝나면 직전 완료 생성이 바뀌어 더는 막히지 않는다.
            unchangedSignatureRef.current = undefined;
            setState((previous) => ({
              ...previous,
              isRunning: false,
              candidate: result,
              lastCompleted: nowCompleted,
              unchangedSignature: undefined,
              failure: undefined,
            }));
            return { status: 'completed', result };
          }
          // COMPLETED인데 result가 없으면 보여 줄 이미지가 없어 실패로 다룬다.
          if (job.status === 'FAILED' || job.status === 'COMPLETED') {
            return fail(withTraceId(job.error ?? UNKNOWN_JOB_ERROR, job.traceId));
          }
        }
      } finally {
        if (runId === runIdRef.current) isRunningRef.current = false;
      }
    },
    [api, waitForNextPoll],
  );

  /** 결과를 적용한 뒤 결과 카드를 닫는다. 마지막 완료 생성(같은 입력 비교·남은 횟수)은 남긴다. */
  const dismissCandidate = useCallback(() => {
    setState((previous) => ({ ...previous, candidate: undefined }));
  }, []);

  /** 새 상품 만들기처럼 이전 생성과 상관없는 흐름으로 돌아갈 때. 진행 중인 작업의 늦은 응답은 무시한다. */
  const reset = useCallback(() => {
    runIdRef.current += 1;
    isRunningRef.current = false;
    lastCompletedRef.current = undefined;
    unchangedSignatureRef.current = undefined;
    stopWaiting();
    setState(IDLE);
  }, [stopWaiting]);

  return { state, start, dismissCandidate, reset };
}

/** 화면(ProductCreatePage)이 받는 대표 이미지 생성 상태·동작. 컨테이너가 그룹 id와 같은 범위로 들고 있는다. */
export type ImageGenerationController = ReturnType<typeof useImageGeneration>;
