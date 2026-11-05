import { useEffect, useRef, useState } from 'react';
import { getApiErrorMessage, toApiError } from '../../api/apiError';
import type {
  AiJobAccepted,
  AiJobError,
  IdeaAnalysisJob,
  IdeaAnalysisResult,
} from './ideaAnalysisTypes';

/** 작업 조회 간격(제안값, CLAUDE.md·api-convention). */
export const AI_JOB_POLL_INTERVAL_MS = 2000;

/** 1차 분석 접수·작업 조회. ROC-41은 목(createMockIdeaAnalysisApi), ROC-42는 실제 API 함수로 바꾼다. */
export interface IdeaAnalysisApi {
  submit: (oneLiner: string) => Promise<AiJobAccepted>;
  getJob: (jobId: string) => Promise<IdeaAnalysisJob>;
}

export type IdeaAnalysisState =
  | { status: 'idle' }
  /** runningPollCount: RUNNING 응답을 받은 횟수. 단계 표시(목)에 쓴다. */
  | { status: 'running'; runningPollCount: number; traceId?: string }
  | { status: 'completed'; result: IdeaAnalysisResult }
  | { status: 'failed'; error: AiJobError };

const IDLE: IdeaAnalysisState = { status: 'idle' };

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
 * start는 완료되면 결과를, 실패·취소되면 null을 돌려준다(다음 화면으로 넘길지 정하는 데 쓴다).
 * 새로 시작하거나 취소하거나 화면을 떠나면 이전 작업의 늦은 응답은 무시한다.
 */
export function useIdeaAnalysis(api: IdeaAnalysisApi) {
  const [state, setState] = useState<IdeaAnalysisState>(IDLE);
  // 지금 작업 번호와 조회 대기(타이머·대기를 끝낼 함수). 화면에 그리지 않는 값이라 ref에 둔다.
  const runIdRef = useRef(0);
  const waitRef = useRef<PendingWait | null>(null);

  /** 기다리던 조회를 멈춘다. 기다리던 start는 바로 이어져 작업 번호를 보고 끝난다. */
  function stopWaiting() {
    const wait = waitRef.current;
    if (!wait) return;
    waitRef.current = null;
    clearTimeout(wait.timer);
    wait.finish();
  }

  function waitForNextPoll(): Promise<void> {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        waitRef.current = null;
        resolve();
      }, AI_JOB_POLL_INTERVAL_MS);
      waitRef.current = { timer, finish: resolve };
    });
  }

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

  async function start(oneLiner: string): Promise<IdeaAnalysisResult | null> {
    stopWaiting();
    const runId = ++runIdRef.current;
    const isStale = () => runId !== runIdRef.current;
    const fail = (error: AiJobError) => {
      if (!isStale()) setState({ status: 'failed', error });
      return null;
    };

    setState({ status: 'running', runningPollCount: 0 });
    let accepted: AiJobAccepted;
    try {
      accepted = await api.submit(oneLiner);
    } catch (error) {
      return fail(toAiJobError(error));
    }

    let runningPollCount = 0;
    for (;;) {
      if (isStale()) return null;
      await waitForNextPoll();
      if (isStale()) return null;

      let job: IdeaAnalysisJob;
      try {
        job = await api.getJob(accepted.jobId);
      } catch (error) {
        return fail(toAiJobError(error));
      }
      if (isStale()) return null;

      if (job.status === 'COMPLETED' && job.result) {
        // 실행 ID는 서버 result가 아니라 작업 응답에 있어 화면에서 result에 붙인다(IdeaAnalysisResult.traceId).
        const result = { ...job.result, ...(job.traceId && { traceId: job.traceId }) };
        setState({ status: 'completed', result });
        return result;
      }
      // COMPLETED인데 result가 없으면 보여 줄 결과가 없어 실패로 다룬다.
      if (job.status === 'FAILED' || job.status === 'COMPLETED') {
        return fail(withTraceId(job.error ?? UNKNOWN_JOB_ERROR, job.traceId));
      }
      if (job.status === 'RUNNING') runningPollCount += 1;
      setState({
        status: 'running',
        runningPollCount,
        ...(job.traceId && { traceId: job.traceId }),
      });
    }
  }

  function cancel() {
    runIdRef.current += 1;
    stopWaiting();
    setState(IDLE);
  }

  return { state, start, cancel };
}
