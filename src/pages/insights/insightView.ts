import { failureKind, isInsightVerified, traceIdOf, withResultMeta } from './insightFormat';
import type {
  AiError,
  AiJobStatus,
  InsightGenerationFailure,
  InsightHistoryItem,
  InsightJob,
  InsightPanelState,
  InsightResult,
} from './insightTypes';

/*
 * AI 인사이트 탭이 그릴 상태(ROC-61, ROC-229). 리포트 칸뿐 아니라 탭(한 줄 결론 카드·서버 판정 카드 표시 여부)도 같은 상태로 정한다.
 */

/** 완료 응답인데 검사를 통과하지 못했을 때. 서버 문구가 없어 화면에서 정했다. */
const UNVERIFIED_MESSAGE = '검사를 통과하지 못한 리포트라 표시하지 않았습니다.';
/** 실패 응답에 error가 없을 때 */
const UNKNOWN_FAILURE_MESSAGE = '잠시 후 다시 시도해 주세요.';

/** hasOperatorAlert: 작업이 FAILED이고 시도 횟수가 있을 때만(백엔드가 3번 실패 후 운영자 알림을 남긴다) */
type FailedView = { kind: 'failed'; message: string; traceId?: string; hasOperatorAlert: boolean };
type PausedView = { kind: 'paused'; message: string };

/** 새로 만들기 실패 안내를 그리는 상태(실패·예산 상한) */
export type InsightFailureView = FailedView | PausedView;

export type InsightView =
  | { kind: 'idle' }
  | { kind: 'running'; status: Extract<AiJobStatus, 'CREATED' | 'RUNNING'>; traceId?: string }
  /** failure: 지난 리포트를 보이는 중 새로 만들기가 실패했을 때(ROC-63). 안내는 리포트 머리 아래에 둔다. */
  | { kind: 'report'; result: InsightResult; failure?: InsightFailureView }
  | FailedView
  | PausedView
  | { kind: 'noData' }
  /** 생성 기록·고른 기록의 결과를 불러오는 중(ROC-229) */
  | { kind: 'loading'; failure?: InsightFailureView }
  /** 생성 기록 목록을 불러오지 못함(ROC-229) */
  | { kind: 'historyError'; error: AiError }
  /** 고른 기록의 결과를 불러오지 못함(ROC-229). 기록 고르기·새로 만들기는 남긴다. */
  | { kind: 'detailError'; error: AiError; failure?: InsightFailureView };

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

function isFailureView(view: InsightView): view is InsightFailureView {
  return view.kind === 'failed' || view.kind === 'paused';
}

/** 실패 안내가 있으면 `{ failure }`, 없으면 빈 객체(키 없음) */
function failureOf(
  state: InsightGenerationFailure | undefined,
  hasCollectedData: boolean,
): { failure?: InsightFailureView } {
  if (!state) return {};
  const view = insightViewOf(state, hasCollectedData);
  return isFailureView(view) ? { failure: view } : {};
}

/**
 * 리포트 칸 상태 → 그릴 상태. 요청 전인데 수집된 반응이 없으면 데이터 없음이다(NO_DATA 화면과 같다).
 * 검사를 모두 통과한 인사이트만 리포트로 그린다(AIR-006).
 */
export function insightViewOf(state: InsightPanelState, hasCollectedData: boolean): InsightView {
  if (state.kind === 'idle') return hasCollectedData ? { kind: 'idle' } : { kind: 'noData' };
  if (state.kind === 'submitting') return { kind: 'running', status: 'CREATED' };
  if (state.kind === 'loading')
    return { kind: 'loading', ...failureOf(state.failure, hasCollectedData) };
  if (state.kind === 'historyError') return { kind: 'historyError', error: state.error };
  if (state.kind === 'detailError') {
    return {
      kind: 'detailError',
      error: state.error,
      ...failureOf(state.failure, hasCollectedData),
    };
  }
  if (state.kind === 'reportWithFailure') {
    const report = insightViewOf({ kind: 'job', job: state.job }, hasCollectedData);
    const failure = insightViewOf(state.failure, hasCollectedData);
    if (report.kind === 'report' && isFailureView(failure)) return { ...report, failure };
    return failure;
  }
  if (state.kind === 'rejected') return errorView(state.error, state.error.details?.traceId, false);
  const { job } = state;
  const traceId = traceIdOf(job);
  switch (job.status) {
    case 'CREATED':
    case 'RUNNING':
      return { kind: 'running', status: job.status, traceId };
    case 'COMPLETED':
      return job.result && isInsightVerified(job.result)
        ? { kind: 'report', result: withResultMeta(job.result, job) }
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

/** 리포트 칸이 쓰는 생성 기록 값(useInsightHistory 결과의 일부) */
export interface HistoryForPanel {
  status: 'loading' | 'ready' | 'error';
  items: readonly InsightHistoryItem[];
  error?: AiError;
  selectedId?: string;
  selected?:
    | { status: 'loading' }
    | { status: 'ready'; result: InsightResult }
    | { status: 'error'; error: AiError };
}

/** 새로 만들기가 실패한 상태인가(작업 실패·검사 미통과 완료·접수 거절 중 실패·예산 상한). NO_DATA는 아니다. */
function isGenerationFailure(job: InsightPanelState): job is InsightGenerationFailure {
  return (job.kind === 'job' || job.kind === 'rejected') && isFailureView(insightViewOf(job, true));
}

/**
 * 리포트 칸 상태 = 생성 작업 + 생성 기록(ROC-229, ROC-63).
 * - 생성 중·데이터 없음은 작업 상태를 그대로 보인다.
 * - 새로 만들기가 실패했거나(예산 상한 포함) 접수가 거절되면, 생성 기록이 있을 때 고른 기록의 리포트에 실패 안내를 더한다
 *   (reportWithFailure: 실패한 생성은 저장하지 않아 지난 리포트를 가리지 않는다). 고른 기록의 결과를 불러오는 중이거나 못 불러왔을 때도
 *   loading·detailError에 같은 안내를 얹어 유지한다. 기록이 없거나 목록을 아직 못 불러왔으면 작업 상태 그대로다.
 * - 요청 전이거나 검사를 통과해 완료된 작업(기록 맨 앞에 들어간다)이면 생성 기록을 따른다:
 *   불러오는 중 → loading, 기록 없음 → idle, 고른 기록의 결과 → 완료 리포트.
 * - 생성 기록을 쓰지 않는 화면(history 없음)은 작업 상태 그대로다.
 * - 요청 전(또는 실패)인데 수집된 반응이 없으면 기록을 보지 않는다(데이터 없음이 먼저, 자리표시·기록 오류를 보이지 않는다).
 */
export function resolveInsightPanelState(
  job: InsightPanelState,
  history: HistoryForPanel | undefined,
  hasCollectedData = true,
): InsightPanelState {
  if (!history) return job;
  const isVerifiedDone =
    job.kind === 'job' &&
    job.job.status === 'COMPLETED' &&
    job.job.result !== undefined &&
    isInsightVerified(job.job.result);
  const failure = isGenerationFailure(job) ? job : undefined;
  if (!hasCollectedData && (job.kind === 'idle' || failure)) return job;
  if (job.kind !== 'idle' && !isVerifiedDone && !failure) return job;
  // 실패 안내는 보여 줄 기록이 있을 때만 리포트 위에 얹는다. 기록을 아직 모르면 실패 화면을 그대로 둔다.
  if (history.status === 'loading') return failure ? job : { kind: 'loading' };
  if (history.status === 'error') {
    return failure ? job : { kind: 'historyError', error: history.error ?? UNKNOWN_HISTORY_ERROR };
  }
  const { selected, selectedId } = history;
  if (history.items.length === 0 || !selected || !selectedId) return job;
  // 실패한 뒤 다른 기록을 고르는 동안(불러오는 중·결과 조회 실패)에도 실패 안내를 유지한다.
  if (selected.status === 'loading') return { kind: 'loading', ...(failure && { failure }) };
  if (selected.status === 'error') {
    return { kind: 'detailError', error: selected.error, ...(failure && { failure }) };
  }
  // 상세 응답은 저장된 결과 JSON뿐이라 실행 ID·생성 시각은 목록의 기록에서 가져온다.
  const item = history.items.find((record) => record.id === selectedId);
  const result = withResultMeta(selected.result, item ?? {});
  const reportJob: InsightJob = {
    jobId: selectedId,
    status: 'COMPLETED',
    ...(result.traceId !== undefined && { traceId: result.traceId }),
    result,
  };
  return failure
    ? { kind: 'reportWithFailure', job: reportJob, failure }
    : { kind: 'job', job: reportJob };
}

const UNKNOWN_HISTORY_ERROR: AiError = { code: 'UNKNOWN', message: UNKNOWN_FAILURE_MESSAGE };
