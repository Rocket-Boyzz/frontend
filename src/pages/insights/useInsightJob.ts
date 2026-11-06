import { useEffect, useRef, useState } from 'react';
import { getApiErrorMessage, toApiError } from '../../api/apiError';
import type { DashboardPeriod } from '../dashboard/dashboardTypes';
import type { AiError, AiJobAccepted, InsightJob, InsightPanelState } from './insightTypes';

/**
 * 작업 조회 간격(제안값, CLAUDE.md·api-convention). ROC-41 useIdeaAnalysis의 같은 이름 상수와 값이 같다.
 * 두 작업이 develop에 모이면 공통 위치로 옮긴다.
 */
export const AI_JOB_POLL_INTERVAL_MS = 2000;

/** 인사이트 접수·작업 조회. ROC-61은 목(createMockInsightApi), ROC-62는 실제 API 함수로 바꾼다. */
export interface InsightJobApi {
  /** 인사이트 요청. 202 + jobId. 400·403·NO_DATA·AI_BUDGET_EXCEEDED는 여기서 바로 실패한다. */
  submit: (request: { productId: string; period: DashboardPeriod }) => Promise<AiJobAccepted>;
  /** GET /api/v1/ai-jobs/{jobId} */
  getJob: (jobId: string) => Promise<InsightJob>;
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
    message: getApiErrorMessage(apiError),
    ...(apiError.requestId && { requestId: apiError.requestId }),
    ...(typeof traceId === 'string' && { details: { traceId } }),
  };
}

/** 리포트는 상품·기간마다 따로다. 기간은 날짜로 구분한다(같은 id라도 운영 기간이 늘면 다른 기간). */
export function jobKey(productId: string, period: DashboardPeriod): string {
  return `${productId}|${period.from}|${period.to}`;
}

/**
 * AI 인사이트 작업 흐름(ADR-013): 접수(202 + jobId) → 2초마다 작업 조회 → CREATED·RUNNING이 아니면(COMPLETED·FAILED·모르는 상태) 멈춘다.
 * 상품·기간마다 작업을 따로 기억해, 다른 조합으로 옮겼다 돌아와도 그 조합의 상태가 보인다.
 * 다른 조합으로 옮겨도 진행 중이던 조회는 계속하고, 같은 조합을 다시 시작하면 이전 작업의 늦은 응답은 무시한다.
 * 화면을 떠나면 모든 조회를 멈춘다.
 * 완료(COMPLETED + result)되면 onCompleted로 그 상품·기간과 작업을 알린다(ROC-229: 생성 기록 맨 앞에 넣는다).
 */
export function useInsightJob(
  api: InsightJobApi,
  productId: string | undefined,
  period: DashboardPeriod | undefined,
  onCompleted?: (target: { productId: string; period: DashboardPeriod }, job: InsightJob) => void,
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

    update({ kind: 'submitting' });
    let accepted: AiJobAccepted;
    try {
      accepted = await api.submit({ productId, period });
    } catch (error) {
      update({ kind: 'rejected', error: toAiError(error) });
      return;
    }
    update({
      kind: 'job',
      job: { jobId: accepted.jobId, type: 'insight', status: accepted.status },
    });

    for (;;) {
      await waitForNextPoll();
      if (isStale()) return;
      let job: InsightJob;
      try {
        job = await api.getJob(accepted.jobId);
      } catch (error) {
        update({ kind: 'rejected', error: toAiError(error) });
        return;
      }
      update({ kind: 'job', job });
      if (job.status === 'COMPLETED' && job.result) onCompleted?.({ productId, period }, job);
      if (!POLLING_STATUSES.has(job.status)) return;
    }
  }

  const state =
    productId !== undefined && period !== undefined
      ? (states[jobKey(productId, period)] ?? IDLE)
      : IDLE;
  return { state, start };
}
