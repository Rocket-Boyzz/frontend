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
import type { AiJobError } from './ideaAnalysisTypes';
import type {
  IntroDraftAccepted,
  IntroDraftJob,
  IntroDraftRequest,
  IntroDraftResult,
} from './introDraftTypes';
import { toSaveFailure } from './productDraftErrors';
import type { ProductCreateErrors } from './productCreateForm';

/** 설명 초안 접수·작업 조회. 운영은 src/api/introDrafts.ts(introDraftApi), 테스트는 목을 넣는다. */
export interface IntroDraftApi {
  submit: (request: IntroDraftRequest) => Promise<IntroDraftAccepted>;
  getJob: (jobId: string) => Promise<IntroDraftJob>;
}

export type IntroDraftState =
  | { status: 'idle' }
  | { status: 'running' }
  | { status: 'completed'; result: IntroDraftResult }
  | { status: 'failed'; error: AiJobError };

/**
 * start가 돌려주는 결과(화면이 초안을 채울지, 칸에 오류를 보일지 정하는 데 쓴다).
 * - completed: 초안을 받았다.
 * - rejected: 접수가 입력 오류(400 REQUIRED_FIELD_MISSING·INVALID_INPUT·INVALID_TEST_PRICE·TOO_MANY_KEYWORDS)로 거절됐다. 칸별 문구를 담는다.
 * - failed: 접수·작업이 실패했다(401·403·503·504, 작업 FAILED, 조회 오류). state에도 같은 오류가 있다.
 */
export type IntroDraftOutcome =
  | { status: 'completed'; result: IntroDraftResult }
  | { status: 'rejected'; fieldErrors: ProductCreateErrors }
  | { status: 'failed'; error: AiJobError };

/** 5xx여도 서버가 정한 문구를 그대로 보이는 코드(AI 연결·예산·시간 초과, 요구사항 §8 "서버 message + 다시 시도"). */
const SERVER_MESSAGE_CODES: ReadonlySet<string> = new Set([
  'AI_UNAVAILABLE',
  'AI_BUDGET_EXCEEDED',
  'AI_TIMEOUT',
]);

/** 폴링 상한(5분, api/aiJobs.ts)에 걸렸을 때의 클라이언트 전용 오류 코드. 서버 코드가 아니다. */
export const INTRO_DRAFT_POLL_TIMEOUT_CODE = 'INTRO_DRAFT_POLL_TIMEOUT';
const INTRO_DRAFT_POLL_TIMEOUT_MESSAGE =
  '초안을 만드는 데 오래 걸리고 있어요. 잠시 후 다시 시도해 주세요.';

const RUNNING: IntroDraftState = { status: 'running' };
const IDLE: IntroDraftState = { status: 'idle' };

/**
 * 2차 설명 초안 작업 흐름(ADR-013): 접수(202 + jobId) → 2초마다 작업 조회 → COMPLETED·FAILED에서 멈춘다.
 * 1차 분석(useIdeaAnalysis)과 같은 규칙이다.
 * - 조회 오류는 기존 재시도 규칙(queryRetry)을 따른다: 연결 끊김·5xx는 연속 MAX_QUERY_RETRIES번까지 2초 뒤 다시 조회하고,
 *   404 JOB_NOT_FOUND·403 FORBIDDEN_COMPANY 같은 4xx와 응답 모양 오류는 바로 실패다. 성공하면 연속 실패 횟수를 비운다.
 * - 접수 응답이 이미 끝난 상태(FAILED 등)여도 error는 조회로 받으므로, 이때는 2초를 기다리지 않고 바로 한 번 조회한다.
 * - 접수한 뒤 AI_JOB_POLL_TIMEOUT_MS(5분, 사용자 결정, 인사이트와 같은 상한) 안에 끝나지 않으면 조회를 멈추고 실패로 둔다. 다시 시도할 수 있다.
 * - 접수는 자동으로 다시 보내지 않는다. 진행 중 start는 무시한다(null). 화면을 떠나거나 다시 시작하면 이전 작업의 늦은 응답은 무시한다.
 * - 초안은 서버에 저장하지 않으므로(ADR-007) 새로고침 뒤 이어 조회하지 않는다.
 */
export function useIntroDraft(api: IntroDraftApi) {
  const [state, setState] = useState<IntroDraftState>(IDLE);
  const runIdRef = useRef(0);
  const isRunningRef = useRef(false);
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
    async (request: IntroDraftRequest): Promise<IntroDraftOutcome | null> => {
      // 같은 렌더 안의 연속 클릭은 state가 바뀌기 전이라 ref로 막는다.
      if (isRunningRef.current) return null;
      isRunningRef.current = true;
      const runId = ++runIdRef.current;
      const isStale = () => runId !== runIdRef.current;
      const fail = (error: AiJobError): IntroDraftOutcome => {
        if (!isStale()) setState({ status: 'failed', error });
        return { status: 'failed', error };
      };

      try {
        setState(RUNNING);
        let accepted: IntroDraftAccepted;
        try {
          accepted = await api.submit(request);
        } catch (error) {
          // 입력 오류는 칸에 보인다(칸 이름·코드별 처리는 수정본 저장과 같은 규칙, productDraftErrors.ts).
          const { fieldErrors } = toSaveFailure(error);
          if (Object.keys(fieldErrors).length > 0) {
            if (!isStale()) setState(IDLE);
            return { status: 'rejected', fieldErrors };
          }
          return fail(toAiJobError(error, SERVER_MESSAGE_CODES));
        }

        const deadline = startPollDeadline();
        // 상한에 걸리면 마지막으로 받은 실행 ID를 남긴다.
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
              code: INTRO_DRAFT_POLL_TIMEOUT_CODE,
              message: INTRO_DRAFT_POLL_TIMEOUT_MESSAGE,
              ...(lastTraceId && { details: { traceId: lastTraceId } }),
            });
          }

          let job: IntroDraftJob;
          try {
            job = await api.getJob(accepted.jobId);
          } catch (error) {
            if (isStale()) return null;
            const apiError = toApiError(error);
            if (shouldRetryQuery(consecutiveFailures, apiError)) {
              consecutiveFailures += 1;
              continue;
            }
            return fail(toAiJobError(apiError, SERVER_MESSAGE_CODES));
          }
          if (isStale()) return null;
          consecutiveFailures = 0;
          if (job.traceId) lastTraceId = job.traceId;

          if (job.status === 'COMPLETED' && job.result) {
            const result: IntroDraftResult = {
              ...job.result,
              ...(job.traceId && { traceId: job.traceId }),
            };
            setState({ status: 'completed', result });
            return { status: 'completed', result };
          }
          // COMPLETED인데 result가 없으면 보여 줄 초안이 없어 실패로 다룬다.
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

  /** 새 상품 만들기처럼 이전 초안과 상관없는 흐름으로 돌아갈 때. 진행 중인 작업의 늦은 응답은 무시한다. */
  const reset = useCallback(() => {
    runIdRef.current += 1;
    isRunningRef.current = false;
    stopWaiting();
    setState(IDLE);
  }, [stopWaiting]);

  return { state, start, reset };
}
