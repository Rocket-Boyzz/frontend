import { useCallback, useEffect, useRef, useState } from 'react';
import { type ApiError, getApiErrorMessage, toApiError } from '../../api/apiError';
import { shouldRetryQuery } from '../../api/queryRetry';
import { clearIdeaJob, type IdeaJob, saveIdeaJob } from './ideaAnalysisStorage';
import type {
  AiJobAccepted,
  AiJobError,
  AiJobStatus,
  IdeaAnalysisJob,
  IdeaAnalysisResult,
} from './ideaAnalysisTypes';

/** 작업 조회 간격(제안값, CLAUDE.md·api-convention). */
export const AI_JOB_POLL_INTERVAL_MS = 2000;

/** 1차 분석 접수·작업 조회. 운영은 src/api/ideaAnalyses.ts(ideaAnalysisApi), 개발·테스트는 목(ideaAnalysisMocks.ts)을 쓴다. */
export interface IdeaAnalysisApi {
  submit: (oneLiner: string) => Promise<AiJobAccepted>;
  getJob: (jobId: string) => Promise<IdeaAnalysisJob>;
}

/** 진행 중인 작업의 서버 상태. 서버는 작업 전체 상태 하나만 주고 단계별 상태는 주지 않는다. */
export type IdeaAnalysisRunningStatus = Extract<AiJobStatus, 'CREATED' | 'RUNNING'>;

export type IdeaAnalysisState =
  | { status: 'idle' }
  /** jobStatus: 마지막으로 받은 서버 상태. 접수 요청 중이거나 아직 조회 전이면 CREATED다. */
  | { status: 'running'; jobStatus: IdeaAnalysisRunningStatus; traceId?: string }
  | { status: 'completed'; result: IdeaAnalysisResult }
  | { status: 'failed'; error: AiJobError };

const IDLE: IdeaAnalysisState = { status: 'idle' };
const STARTING: IdeaAnalysisState = { status: 'running', jobStatus: 'CREATED' };

/** FAILED인데 error가 없는 응답. 명세에 없는 경우라 화면 기본 문구를 쓰게 message를 비운다. */
const UNKNOWN_JOB_ERROR: AiJobError = { code: 'UNKNOWN_ERROR', message: '' };

/** 접수·조회 요청 자체가 실패했을 때(400·503·연결 실패). 서버 문구 규칙은 getApiErrorMessage를 따른다. */
function toAiJobError(error: unknown): AiJobError {
  const apiError = toApiError(error);
  return {
    code: apiError.code,
    message: getApiErrorMessage(apiError),
    ...(apiError.requestId && { requestId: apiError.requestId }),
    ...(apiError.details && { details: apiError.details }),
  };
}

/**
 * 작업 조회 오류가 일시적일 수 있는지(연결 끊김·시간 초과·5xx). 이 경우 서버의 작업은 계속될 수 있어 보관을 남긴다.
 * 그 밖의 오류(404 JOB_NOT_FOUND·403 FORBIDDEN_COMPANY 등)는 다시 조회해도 같아 작업 보관을 지운다.
 */
function isTransientPollError(error: ApiError): boolean {
  return error.status === null || error.status >= 500;
}

/** 작업 응답의 traceId를 오류에 붙여 화면이 실행 ID를 보이게 한다. 오류에 이미 있으면 그것을 쓴다. */
function withTraceId(error: AiJobError, traceId: string | undefined): AiJobError {
  if (!traceId || error.details?.traceId) return error;
  return { ...error, details: { ...error.details, traceId } };
}

interface PendingWait {
  timer: ReturnType<typeof setTimeout>;
  finish: () => void;
}

/**
 * 1차 분석 작업 흐름(ADR-013): 접수(202 + jobId) → 2초마다 작업 조회 → COMPLETED·FAILED에서 멈춘다.
 * start·resume은 완료되면 결과를, 실패·취소되면 null을 돌려준다(다음 화면으로 넘길지 정하는 데 쓴다).
 * 접수한 작업은 naeil.biz.ideaJob에 보관해 새로고침 뒤 resume으로 이어 조회한다(끝나면 지운다).
 * 새로 시작하거나 취소하거나 화면을 떠나면 이전 작업의 늦은 응답은 무시한다.
 */
export function useIdeaAnalysis(api: IdeaAnalysisApi) {
  const [state, setState] = useState<IdeaAnalysisState>(IDLE);
  // 지금 작업 번호와 조회 대기(타이머·대기를 끝낼 함수). 화면에 그리지 않는 값이라 ref에 둔다.
  const runIdRef = useRef(0);
  const waitRef = useRef<PendingWait | null>(null);

  // 아래 함수는 화면을 처음 열 때 한 번 부르는 resume(컨테이너의 useEffect)이 의존성 경고 없이 쓸 수 있게 useCallback으로 둔다.

  /** 기다리던 조회를 멈춘다. 기다리던 start는 바로 이어져 작업 번호를 보고 끝난다. */
  const stopWaiting = useCallback(() => {
    const wait = waitRef.current;
    if (!wait) return;
    waitRef.current = null;
    clearTimeout(wait.timer);
    wait.finish();
  }, []);

  const waitForNextPoll = useCallback((): Promise<void> => {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        waitRef.current = null;
        resolve();
      }, AI_JOB_POLL_INTERVAL_MS);
      waitRef.current = { timer, finish: resolve };
    });
  }, []);

  useEffect(() => {
    const runId = runIdRef;
    const wait = waitRef;
    return () => {
      runId.current += 1;
      const pending = wait.current;
      wait.current = null;
      if (!pending) return;
      clearTimeout(pending.timer);
      pending.finish();
    };
  }, []);

  /** 새 작업 번호를 받고 이전 작업의 조회·대기를 멈춘다. */
  const beginRun = useCallback((): number => {
    stopWaiting();
    return ++runIdRef.current;
  }, [stopWaiting]);

  /**
   * 작업 하나를 COMPLETED·FAILED가 될 때까지 2초마다 조회한다.
   * 조회 오류는 기존 재시도 규칙(queryRetry)을 따른다: 연결 끊김·5xx는 연속 MAX_QUERY_RETRIES번까지 2초 뒤 다시 조회하고,
   * 404 JOB_NOT_FOUND·403 FORBIDDEN_COMPANY 같은 4xx와 응답 모양 오류는 바로 실패로 둔다. 성공하면 연속 실패 횟수를 비운다.
   * 완료·실패·4xx일 때 보관한 작업(naeil.biz.ideaJob)을 지운다. 화면을 떠나 멈출 때는 지우지 않는다(돌아오면 이어 간다).
   */
  const follow = useCallback(
    async (
      runId: number,
      jobId: string,
      { pollNow }: { pollNow: boolean },
    ): Promise<IdeaAnalysisResult | null> => {
      const isStale = () => runId !== runIdRef.current;
      const fail = (error: AiJobError) => {
        if (!isStale()) setState({ status: 'failed', error });
        return null;
      };

      let isFirstPoll = pollNow;
      let consecutiveFailures = 0;
      for (;;) {
        if (isStale()) return null;
        if (!isFirstPoll) await waitForNextPoll();
        isFirstPoll = false;
        if (isStale()) return null;

        let job: IdeaAnalysisJob;
        try {
          job = await api.getJob(jobId);
        } catch (error) {
          if (isStale()) return null;
          const apiError = toApiError(error);
          if (shouldRetryQuery(consecutiveFailures, apiError)) {
            consecutiveFailures += 1;
            continue;
          }
          if (!isTransientPollError(apiError)) clearIdeaJob();
          return fail(toAiJobError(apiError));
        }
        if (isStale()) return null;
        consecutiveFailures = 0;

        if (job.status === 'COMPLETED' && job.result) {
          clearIdeaJob();
          // 실행 ID는 서버 result가 아니라 작업 응답에 있어 화면에서 result에 붙인다(IdeaAnalysisResult.traceId).
          const result = { ...job.result, ...(job.traceId && { traceId: job.traceId }) };
          setState({ status: 'completed', result });
          return result;
        }
        // COMPLETED인데 result가 없으면 보여 줄 결과가 없어 실패로 다룬다.
        if (job.status === 'FAILED' || job.status === 'COMPLETED') {
          clearIdeaJob();
          return fail(withTraceId(job.error ?? UNKNOWN_JOB_ERROR, job.traceId));
        }
        setState({
          status: 'running',
          jobStatus: job.status === 'RUNNING' ? 'RUNNING' : 'CREATED',
          ...(job.traceId && { traceId: job.traceId }),
        });
      }
    },
    [api, waitForNextPoll],
  );

  const start = useCallback(
    async (oneLiner: string): Promise<IdeaAnalysisResult | null> => {
      const runId = beginRun();
      setState(STARTING);
      let accepted: AiJobAccepted;
      try {
        accepted = await api.submit(oneLiner);
      } catch (error) {
        if (runId === runIdRef.current) setState({ status: 'failed', error: toAiJobError(error) });
        return null;
      }
      if (runId !== runIdRef.current) return null;

      // 네이버 조회는 작업 조회가 와야 이어 간다. 새로고침해도 이 작업을 이어 조회하려고 jobId를 보관한다.
      saveIdeaJob({ jobId: accepted.jobId, oneLiner, startedAt: new Date().toISOString() });
      return follow(runId, accepted.jobId, { pollNow: false });
    },
    [api, beginRun, follow],
  );

  /** 새로고침 등으로 끊긴 작업을 보관한 jobId로 이어 조회한다. 접수는 다시 하지 않고 첫 조회를 바로 보낸다. */
  const resume = useCallback(
    (job: IdeaJob): Promise<IdeaAnalysisResult | null> => {
      const runId = beginRun();
      setState(STARTING);
      return follow(runId, job.jobId, { pollNow: true });
    },
    [beginRun, follow],
  );

  /** 사용자가 분석을 그만둔다(탭 전환·입력 수정). 보관한 작업도 지워 새로고침해도 되살아나지 않게 한다. */
  const cancel = useCallback(() => {
    runIdRef.current += 1;
    stopWaiting();
    clearIdeaJob();
    setState(IDLE);
  }, [stopWaiting]);

  return { state, start, resume, cancel };
}
