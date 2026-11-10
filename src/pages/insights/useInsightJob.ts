import { useEffect, useRef, useState } from 'react';
import {
  AI_JOB_POLL_INTERVAL_MS,
  AI_JOB_POLL_TIMEOUT_MS,
  isPollDeadlineReached,
  startPollDeadline,
} from '../../api/aiJobs';
import { type ApiError, getApiErrorMessage, toApiError } from '../../api/apiError';
import type { DashboardPeriod } from '../dashboard/dashboardTypes';
import type { AiError, AiJobAccepted, InsightJob, InsightPanelState } from './insightTypes';

// 작업 조회 간격은 AI 작업 공통 값(api/aiJobs.ts)이다. 기존 import 경로를 위해 다시 내보낸다.
export { AI_JOB_POLL_INTERVAL_MS };

/** 폴링 상한(사용자 결정 2026-11-09). 값과 판정은 AI 작업 공통(api/aiJobs.ts)이다. 접수 뒤 이 시간 안에 끝나지 않으면 조회를 멈추고 일반 실패로 보인다. */
export const INSIGHT_POLL_TIMEOUT_MS = AI_JOB_POLL_TIMEOUT_MS;

/** 폴링 상한에 걸렸을 때의 클라이언트 전용 오류 코드. 서버 코드가 아니라 화면은 일반 실패로 그린다. */
export const INSIGHT_POLL_TIMEOUT_CODE = 'INSIGHT_POLL_TIMEOUT';
const INSIGHT_POLL_TIMEOUT_MESSAGE = '생성이 오래 걸리고 있어요. 잠시 후 다시 시도해 주세요.';

/** 인사이트 접수·작업 조회. 실제 API는 api/insights.ts(insightJobApi), 목은 insightMocks.ts(createMockInsightApi, 테스트·미리보기용). */
export interface InsightJobApi {
  /** 인사이트 요청. 202 + jobId. 400·403·NO_DATA·AI_BUDGET_EXCEEDED는 여기서 바로 실패한다. */
  submit: (request: { productId: string; period: DashboardPeriod }) => Promise<AiJobAccepted>;
  /** GET /api/v1/ai-jobs/{jobId} */
  getJob: (jobId: string) => Promise<InsightJob>;
}

/** 폴링 상한에 걸린 작업. 마지막으로 받은 실행 ID는 남기고 일반 실패로 보인다. */
function pollTimeoutJob(job: InsightJob): InsightJob {
  return {
    jobId: job.jobId,
    type: 'insight',
    status: 'FAILED',
    ...(job.traceId && { traceId: job.traceId }),
    error: { code: INSIGHT_POLL_TIMEOUT_CODE, message: INSIGHT_POLL_TIMEOUT_MESSAGE },
  };
}

const IDLE: InsightPanelState = { kind: 'idle' };
/** 이 상태일 때만 다시 조회한다. COMPLETED·FAILED는 물론 명세에 없는 상태가 와도 조회를 멈춘다. */
const POLLING_STATUSES: ReadonlySet<string> = new Set(['CREATED', 'RUNNING']);

/** 접수·조회 요청 자체가 실패했을 때(400·503·연결 실패). 서버 문구 규칙은 getApiErrorMessage를 따른다. */
export function toAiError(error: unknown): AiError {
  const apiError = toApiError(error);
  const traceId = apiError.details?.traceId;
  return {
    code: apiError.code,
    message: toAiErrorMessage(apiError),
    ...(apiError.requestId && { requestId: apiError.requestId }),
    ...(typeof traceId === 'string' && { details: { traceId } }),
  };
}

/**
 * 예산 상한(503 AI_BUDGET_EXCEEDED)은 서버가 정한 문장을 화면 안내("리포트 생성을 일시 중단했어요. …")에 이어 붙이므로
 * 5xx여도 서버 문구를 그대로 쓴다. 그 밖의 5xx·연결 실패는 getApiErrorMessage 규칙을 따른다.
 */
function toAiErrorMessage(apiError: ApiError): string {
  if (apiError.code === 'AI_BUDGET_EXCEEDED' && apiError.message) return apiError.message;
  return getApiErrorMessage(apiError);
}

/**
 * 작업 조회 오류 중 다음 조회가 다시 시도하면 되는 것: AI 연결 오류(503 AI_UNAVAILABLE·504 AI_TIMEOUT)·서버 오류(5xx)·연결 실패.
 * 서버는 이때 작업을 바꾸지 않는다. 404 JOB_NOT_FOUND·403 등 4xx와 예상과 다른 응답(200)은 다시 해도 같아 멈춘다.
 */
function isRetryablePollError(error: unknown): boolean {
  const { status } = toApiError(error);
  return status === null || status >= 500;
}

/** 리포트는 상품·기간마다 따로다. 기간은 날짜로 구분한다(같은 id라도 운영 기간이 늘면 다른 기간). */
export function jobKey(productId: string, period: DashboardPeriod): string {
  return `${productId}|${period.from}|${period.to}`;
}

/**
 * AI 인사이트 작업 흐름(ADR-013): 접수(202 + jobId) → 2초마다 작업 조회 → CREATED·RUNNING이 아니면(COMPLETED·FAILED·모르는 상태) 멈춘다.
 * - 접수 응답이 이미 COMPLETED(같은 날 결과 재사용)이면 2초를 기다리지 않고 바로 한 번 조회한다.
 * - 조회 중 AI 연결 오류(5xx·연결 실패)는 작업을 바꾸지 않고 다음 조회가 다시 시도한다. 그 밖의 오류는 멈추고 rejected로 넘긴다.
 * - 접수한 뒤 INSIGHT_POLL_TIMEOUT_MS(5분) 안에 끝나지 않으면 멈추고 일반 실패(FAILED)로 보인다. 다시 시도할 수 있다.
 * 상품·기간마다 작업을 따로 기억해, 다른 조합으로 옮겼다 돌아와도 그 조합의 상태가 보인다.
 * 다른 조합으로 옮겨도 진행 중이던 조회는 계속하고, 같은 조합을 다시 시작하면 이전 작업의 늦은 응답은 무시한다.
 * 화면을 떠나면 모든 조회를 멈춘다.
 * 완료(COMPLETED + result)되면 onCompleted로 그 상품·기간과 작업을 알린다(ROC-229: 생성 기록 맨 앞에 넣는다).
 * 접수 응답을 받으면 바로 onAccepted로 알린다(ROC-222: 같은 날 결과를 다시 쓴 COMPLETED면 조회 결과를 기다리지 않고 버튼을 잠근다).
 * 작업이 끝나면(접수·조회 거절, 폴링 상한, COMPLETED·FAILED·모르는 상태) 그때의 상태를 onSettled로 알린다
 * (ROC-64: 화면이 실패인지 보고 다시 시도 대기를 건다). 늦게 온 응답·화면을 떠난 뒤의 응답은 알리지 않는다.
 */
export function useInsightJob(
  api: InsightJobApi,
  productId: string | undefined,
  period: DashboardPeriod | undefined,
  onCompleted?: (target: { productId: string; period: DashboardPeriod }, job: InsightJob) => void,
  onAccepted?: (
    target: { productId: string; period: DashboardPeriod },
    accepted: AiJobAccepted,
  ) => void,
  onSettled?: (
    target: { productId: string; period: DashboardPeriod },
    state: InsightPanelState,
  ) => void,
) {
  const [states, setStates] = useState<Readonly<Record<string, InsightPanelState>>>({});
  // 조합별 작업 번호와 조회 대기 타이머. 화면에 그리지 않는 값이라 ref에 둔다.
  const runIdsRef = useRef(new Map<string, number>());
  const timersRef = useRef(new Set<ReturnType<typeof setTimeout>>());
  const isMountedRef = useRef(true);

  useEffect(() => {
    const timers = timersRef.current;
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      timers.forEach(clearTimeout);
      timers.clear();
    };
  }, []);

  const waitForNextPoll = () =>
    new Promise<void>((resolve) => {
      const timer = setTimeout(() => {
        timersRef.current.delete(timer);
        resolve();
      }, AI_JOB_POLL_INTERVAL_MS);
      timersRef.current.add(timer);
    });

  async function start(): Promise<void> {
    if (productId === undefined || period === undefined) return;
    const key = jobKey(productId, period);
    const runId = (runIdsRef.current.get(key) ?? 0) + 1;
    runIdsRef.current.set(key, runId);
    const isStale = () => !isMountedRef.current || runIdsRef.current.get(key) !== runId;
    const update = (state: InsightPanelState) => {
      if (!isStale()) setStates((prev) => ({ ...prev, [key]: state }));
    };
    // 더 조회하지 않는 마지막 상태를 정한다.
    const settle = (state: InsightPanelState) => {
      update(state);
      if (!isStale()) onSettled?.({ productId, period }, state);
    };

    update({ kind: 'submitting' });
    let accepted: AiJobAccepted;
    try {
      accepted = await api.submit({ productId, period });
    } catch (error) {
      settle({ kind: 'rejected', error: toAiError(error) });
      return;
    }
    if (!isStale()) onAccepted?.({ productId, period }, accepted);
    // 접수 응답이 COMPLETED여도(같은 날 결과 재사용) result는 조회로 받으므로, 받기 전까지는 진행 중으로 보인다.
    // 그대로 COMPLETED를 넣으면 result가 없어 "검사를 통과하지 못한 리포트" 실패 화면이 그려진다.
    const pending: InsightJob = {
      jobId: accepted.jobId,
      type: 'insight',
      status: POLLING_STATUSES.has(accepted.status) ? accepted.status : 'CREATED',
    };
    update({ kind: 'job', job: pending });

    const deadline = startPollDeadline();
    let lastJob = pending;
    // 접수 응답이 이미 끝난 작업이면(같은 날 결과 재사용) 기다리지 않고 바로 조회한다.
    let shouldWait = POLLING_STATUSES.has(accepted.status);
    for (;;) {
      if (shouldWait) await waitForNextPoll();
      shouldWait = true;
      if (isStale()) return;
      if (isPollDeadlineReached(deadline)) {
        settle({ kind: 'job', job: pollTimeoutJob(lastJob) });
        return;
      }
      let job: InsightJob;
      try {
        job = await api.getJob(accepted.jobId);
      } catch (error) {
        if (isRetryablePollError(error)) continue;
        settle({ kind: 'rejected', error: toAiError(error) });
        return;
      }
      lastJob = job;
      const jobState: InsightPanelState = { kind: 'job', job };
      update(jobState);
      // 늦게 온 응답(화면을 떠났거나 같은 조합을 다시 시작함)은 생성 기록에 넣지 않는다.
      if (job.status === 'COMPLETED' && job.result && !isStale()) {
        onCompleted?.({ productId, period }, job);
      }
      if (POLLING_STATUSES.has(job.status)) continue;
      if (!isStale()) onSettled?.({ productId, period }, jobState);
      return;
    }
  }

  const state =
    productId !== undefined && period !== undefined
      ? (states[jobKey(productId, period)] ?? IDLE)
      : IDLE;
  return { state, start };
}
