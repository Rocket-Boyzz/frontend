import { failureKind, isInsightVerified, traceIdOf } from './insightFormat';
import type { AiError, AiJobStatus, InsightPanelState, InsightResult } from './insightTypes';

/*
 * AI 인사이트 탭이 그릴 상태(ROC-61, ROC-229). 리포트 칸뿐 아니라 탭(한 줄 결론 카드·서버 판정 카드 표시 여부)도 같은 상태로 정한다.
 */

/** 완료 응답인데 검사를 통과하지 못했을 때. 서버 문구가 없어 화면에서 정했다. */
const UNVERIFIED_MESSAGE = '검사를 통과하지 못한 리포트라 표시하지 않았습니다.';
/** 실패 응답에 error가 없을 때 */
const UNKNOWN_FAILURE_MESSAGE = '잠시 후 다시 시도해 주세요.';

export type InsightView =
  | { kind: 'idle' }
  | { kind: 'running'; status: Extract<AiJobStatus, 'CREATED' | 'RUNNING'>; traceId?: string }
  | { kind: 'report'; result: InsightResult }
  /** hasOperatorAlert: 작업이 FAILED이고 시도 횟수가 있을 때만(백엔드가 3번 실패 후 운영자 알림을 남긴다) */
  | { kind: 'failed'; message: string; traceId?: string; hasOperatorAlert: boolean }
  | { kind: 'paused'; message: string }
  | { kind: 'noData' };

function errorView(
  error: AiError,
  traceId: string | undefined,
  isJobFailure: boolean,
): InsightView {
  const kind = failureKind(error.code);
  if (kind === 'paused') return { kind, message: error.message };
  if (kind === 'noData') return { kind };
  return {
    kind,
    message: error.message || UNKNOWN_FAILURE_MESSAGE,
    traceId,
    hasOperatorAlert: isJobFailure && error.details?.attempts !== undefined,
  };
}

function failedView(message: string, traceId: string | undefined): InsightView {
  return { kind: 'failed', message, traceId, hasOperatorAlert: false };
}

/**
 * 리포트 칸 상태 → 그릴 상태. 요청 전인데 수집된 반응이 없으면 데이터 없음이다(NO_DATA 화면과 같다).
 * 검사를 모두 통과한 인사이트만 리포트로 그린다(AIR-006).
 */
export function insightViewOf(state: InsightPanelState, hasCollectedData: boolean): InsightView {
  if (state.kind === 'idle') return hasCollectedData ? { kind: 'idle' } : { kind: 'noData' };
  if (state.kind === 'submitting') return { kind: 'running', status: 'CREATED' };
  if (state.kind === 'rejected') return errorView(state.error, state.error.details?.traceId, false);
  const { job } = state;
  const traceId = traceIdOf(job);
  switch (job.status) {
    case 'CREATED':
    case 'RUNNING':
      return { kind: 'running', status: job.status, traceId };
    case 'COMPLETED':
      return job.result && isInsightVerified(job.result)
        ? { kind: 'report', result: job.result }
        : failedView(UNVERIFIED_MESSAGE, traceId);
    case 'FAILED':
      return job.error
        ? errorView(job.error, traceId, true)
        : failedView(UNKNOWN_FAILURE_MESSAGE, traceId);
    default:
      // 명세에 없는 상태가 오면 화면이 깨지지 않게 실패로 보인다.
      return failedView(UNKNOWN_FAILURE_MESSAGE, traceId);
  }
}
