import { describe, expect, it } from 'vitest';
import {
  MOCK_BUDGET_EXCEEDED,
  MOCK_INSIGHT_FAILED,
  MOCK_INSIGHT_HISTORY,
  MOCK_INSIGHT_RESULT,
  MOCK_NO_DATA,
  MOCK_RUNNING_TRACE_ID,
  MOCK_VALIDATION_FAILED,
} from './insightMocks';
import type { AiError, InsightJob, InsightPanelState } from './insightTypes';
import { type HistoryForPanel, insightViewOf, resolveInsightPanelState } from './insightView';

const [LATEST] = MOCK_INSIGHT_HISTORY;
const READY: HistoryForPanel = {
  status: 'ready',
  items: MOCK_INSIGHT_HISTORY,
  selectedId: LATEST.id,
  selected: { status: 'ready', result: MOCK_INSIGHT_RESULT },
};
const IDLE: InsightPanelState = { kind: 'idle' };

describe('ROC-229 리포트 칸 상태 = 생성 작업 + 생성 기록', () => {
  it('생성 기록이 없으면(연결 전) 작업 상태 그대로다', () => {
    expect(resolveInsightPanelState(IDLE, undefined)).toBe(IDLE);
  });

  it('요청 전이면 생성 기록을 따른다: 불러오는 중 → loading, 빈 목록 → idle, 고른 결과 → 완료 리포트', () => {
    expect(resolveInsightPanelState(IDLE, { status: 'loading', items: [] })).toEqual({
      kind: 'loading',
    });
    expect(resolveInsightPanelState(IDLE, { status: 'ready', items: [] })).toEqual(IDLE);
    expect(resolveInsightPanelState(IDLE, { ...READY, selected: { status: 'loading' } })).toEqual({
      kind: 'loading',
    });
    expect(resolveInsightPanelState(IDLE, READY)).toEqual({
      kind: 'job',
      job: {
        jobId: LATEST.id,
        status: 'COMPLETED',
        traceId: MOCK_INSIGHT_RESULT.traceId,
        result: MOCK_INSIGHT_RESULT,
      },
    });
  });

  it('목록을 불러오지 못하면 historyError, 고른 기록의 결과만 못 불러오면 detailError다(기록 고르기는 남는다)', () => {
    const error = { code: 'INTERNAL_ERROR', message: '오류' };
    expect(resolveInsightPanelState(IDLE, { status: 'error', items: [], error })).toEqual({
      kind: 'historyError',
      error,
    });
    expect(
      resolveInsightPanelState(IDLE, { ...READY, selected: { status: 'error', error } }),
    ).toEqual({ kind: 'detailError', error });
  });

  it('수집된 반응이 없으면(요청 전) 생성 기록을 보지 않고 요청 전 그대로라 데이터 없음이 먼저다', () => {
    const error = { code: 'INTERNAL_ERROR', message: '오류' };
    expect(resolveInsightPanelState(IDLE, { status: 'loading', items: [] }, false)).toBe(IDLE);
    expect(resolveInsightPanelState(IDLE, { status: 'error', items: [], error }, false)).toBe(IDLE);
    expect(resolveInsightPanelState(IDLE, READY, false)).toBe(IDLE);
  });

  it('생성 중·접수 중이면 기록이 있어도 작업 상태를 보인다', () => {
    const running: InsightPanelState = {
      kind: 'job',
      job: { jobId: 'job-9', status: 'RUNNING' },
    };
    expect(resolveInsightPanelState({ kind: 'submitting' }, READY)).toEqual({
      kind: 'submitting',
    });
    expect(resolveInsightPanelState(running, READY)).toBe(running);
  });

  describe('ROC-63 기록이 있는 상품·기간에서 새로 만들기가 실패해도 지난 리포트를 가리지 않는다', () => {
    const failed: InsightPanelState = {
      kind: 'job',
      job: { jobId: 'job-9', status: 'FAILED', error: MOCK_VALIDATION_FAILED },
    };
    const reportJob = {
      jobId: LATEST.id,
      status: 'COMPLETED',
      traceId: MOCK_INSIGHT_RESULT.traceId,
      result: MOCK_INSIGHT_RESULT,
    };

    it('작업이 실패하면 고른 기록의 리포트에 실패 안내를 더한다', () => {
      expect(resolveInsightPanelState(failed, READY)).toEqual({
        kind: 'reportWithFailure',
        job: reportJob,
        failure: failed,
      });
    });

    it('월 예산 상한(접수 거절)도 같은 원칙이다', () => {
      const paused: InsightPanelState = { kind: 'rejected', error: MOCK_BUDGET_EXCEEDED };
      expect(resolveInsightPanelState(paused, READY)).toEqual({
        kind: 'reportWithFailure',
        job: reportJob,
        failure: paused,
      });
    });

    it('접수 거절 중 일반 실패(그 밖의 오류 코드)도 지난 리포트를 가리지 않는다', () => {
      const rejected: InsightPanelState = {
        kind: 'rejected',
        error: { code: 'AI_UNAVAILABLE', message: 'LLM 응답 오류' },
      };
      expect(resolveInsightPanelState(rejected, READY)).toMatchObject({
        kind: 'reportWithFailure',
        failure: rejected,
      });
    });

    it('검사를 통과하지 못한 완료도 저장되지 않는 실패라 지난 리포트에 안내를 더한다', () => {
      const unverified: InsightPanelState = {
        kind: 'job',
        job: {
          jobId: 'job-9',
          status: 'COMPLETED',
          result: {
            ...MOCK_INSIGHT_RESULT,
            checks: { ...MOCK_INSIGHT_RESULT.checks, numbers: 'fail' },
          },
        },
      };
      expect(resolveInsightPanelState(unverified, READY)).toEqual({
        kind: 'reportWithFailure',
        job: reportJob,
        failure: unverified,
      });
    });

    it('고른 기록을 바꾸면 바꾼 기록의 리포트에 실패 안내가 따라온다', () => {
      const other = MOCK_INSIGHT_HISTORY[1];
      const result = { ...MOCK_INSIGHT_RESULT, traceId: other.traceId };
      expect(
        resolveInsightPanelState(failed, {
          ...READY,
          selectedId: other.id,
          selected: { status: 'ready', result },
        }),
      ).toMatchObject({
        kind: 'reportWithFailure',
        job: { jobId: other.id, result },
        failure: failed,
      });
    });

    it('실패한 뒤 다른 기록을 고르는 동안(불러오는 중)에도 실패 안내를 유지한다', () => {
      const paused: InsightPanelState = { kind: 'rejected', error: MOCK_BUDGET_EXCEEDED };
      const loading: HistoryForPanel = { ...READY, selected: { status: 'loading' } };
      expect(resolveInsightPanelState(failed, loading)).toEqual({
        kind: 'loading',
        failure: failed,
      });
      expect(resolveInsightPanelState(paused, loading)).toEqual({
        kind: 'loading',
        failure: paused,
      });
    });

    it('실패한 뒤 고른 기록의 결과를 못 불러와도(detailError) 실패 안내를 유지한다', () => {
      const error = { code: 'INTERNAL_ERROR', message: '오류' };
      expect(
        resolveInsightPanelState(failed, { ...READY, selected: { status: 'error', error } }),
      ).toEqual({ kind: 'detailError', error, failure: failed });
    });

    it('실패가 없을 때의 loading·detailError에는 failure 키가 없다(기존 모양 그대로)', () => {
      const error = { code: 'INTERNAL_ERROR', message: '오류' };
      expect(resolveInsightPanelState(IDLE, { ...READY, selected: { status: 'loading' } })).toEqual(
        {
          kind: 'loading',
        },
      );
      expect(
        resolveInsightPanelState(IDLE, { ...READY, selected: { status: 'error', error } }),
      ).toEqual({ kind: 'detailError', error });
    });

    it('데이터 없음(NO_DATA)은 지금처럼 작업 상태를 그대로 보인다', () => {
      const noData: InsightPanelState = { kind: 'rejected', error: MOCK_NO_DATA };
      expect(resolveInsightPanelState(noData, READY)).toBe(noData);
    });

    it('기록이 하나도 없으면 지금처럼 실패 화면(작업 상태)이다', () => {
      const paused: InsightPanelState = { kind: 'rejected', error: MOCK_BUDGET_EXCEEDED };
      expect(resolveInsightPanelState(failed, { status: 'ready', items: [] })).toBe(failed);
      expect(resolveInsightPanelState(paused, { status: 'ready', items: [] })).toBe(paused);
    });

    it('기록을 아직 모르면(불러오는 중·목록 오류) 실패 화면을 그대로 둔다', () => {
      const error = { code: 'INTERNAL_ERROR', message: '오류' };
      expect(resolveInsightPanelState(failed, { status: 'loading', items: [] })).toBe(failed);
      expect(resolveInsightPanelState(failed, { status: 'error', items: [], error })).toBe(failed);
    });

    it('수집된 반응이 없으면 기록을 보지 않고 작업 상태 그대로다', () => {
      expect(resolveInsightPanelState(failed, READY, false)).toBe(failed);
    });
  });

  it('검사를 통과해 완료된 작업은 기록 맨 앞에 들어가므로 기록에서 고른 결과를 보인다', () => {
    const done: InsightPanelState = {
      kind: 'job',
      job: { jobId: 'job-9', status: 'COMPLETED', result: MOCK_INSIGHT_RESULT },
    };
    expect(resolveInsightPanelState(done, READY)).toMatchObject({
      kind: 'job',
      job: { jobId: LATEST.id },
    });
  });
});

describe('ROC-63 지난 리포트 + 실패 안내 상태를 그릴 상태로 바꾼다', () => {
  const report: InsightJob = {
    jobId: LATEST.id,
    status: 'COMPLETED',
    traceId: MOCK_INSIGHT_RESULT.traceId,
    result: MOCK_INSIGHT_RESULT,
  };

  it('작업 실패면 리포트 상태에 화면 고정 문구·실행 ID를 담은 failed 안내가 붙는다(서버 문구·코드는 담지 않는다, ROC-220)', () => {
    const view = insightViewOf(
      {
        kind: 'reportWithFailure',
        job: report,
        failure: {
          kind: 'job',
          job: {
            jobId: 'job-9',
            status: 'FAILED',
            traceId: MOCK_RUNNING_TRACE_ID,
            error: MOCK_VALIDATION_FAILED,
          },
        },
      },
      true,
    );
    expect(view).toEqual({
      kind: 'report',
      result: MOCK_INSIGHT_RESULT,
      failure: {
        kind: 'failed',
        message: '생성 중 오류가 발생했어요. 잠시 후 다시 시도해 주세요.',
        traceId: MOCK_RUNNING_TRACE_ID,
      },
    });
  });

  it('월 예산 상한이면 paused 안내가 붙는다(다시 시도 없음)', () => {
    expect(
      insightViewOf(
        {
          kind: 'reportWithFailure',
          job: report,
          failure: { kind: 'rejected', error: MOCK_BUDGET_EXCEEDED },
        },
        true,
      ),
    ).toEqual({
      kind: 'report',
      result: MOCK_INSIGHT_RESULT,
      failure: { kind: 'paused', message: MOCK_BUDGET_EXCEEDED.message },
    });
  });

  it('불러오는 중·결과 조회 실패에 실패 안내가 붙어도 그 상태로 그린다', () => {
    const failure = { kind: 'rejected' as const, error: MOCK_BUDGET_EXCEEDED };
    const paused = { kind: 'paused', message: MOCK_BUDGET_EXCEEDED.message };
    expect(insightViewOf({ kind: 'loading', failure }, true)).toEqual({
      kind: 'loading',
      failure: paused,
    });
    const error = { code: 'INTERNAL_ERROR', message: '오류' };
    expect(insightViewOf({ kind: 'detailError', error, failure }, true)).toEqual({
      kind: 'detailError',
      error,
      failure: paused,
    });
    expect(insightViewOf({ kind: 'loading' }, true)).toEqual({ kind: 'loading' });
  });

  it('실패가 없는 완료 리포트에는 failure가 없다', () => {
    expect(insightViewOf({ kind: 'job', job: report }, true)).toEqual({
      kind: 'report',
      result: MOCK_INSIGHT_RESULT,
    });
  });
});

describe('ROC-62 실제 응답 모양: 실행 ID·생성 시각은 결과 안이 아니라 작업 응답·기록에 있다', () => {
  const { traceId: _traceId, generatedAt: _generatedAt, ...REAL_RESULT } = MOCK_INSIGHT_RESULT;
  void _traceId;
  void _generatedAt;

  it('완료 작업 응답 최상위의 traceId·generatedAt을 리포트 결과에 채운다', () => {
    const view = insightViewOf(
      {
        kind: 'job',
        job: {
          jobId: 'job-1',
          status: 'COMPLETED',
          traceId: 'run-top',
          generatedAt: '2026-10-26T00:12:00Z',
          result: REAL_RESULT,
        },
      },
      true,
    );
    expect(view).toMatchObject({
      kind: 'report',
      result: { traceId: 'run-top', generatedAt: '2026-10-26T00:12:00Z' },
    });
  });

  it('결과 안에 이미 있는 값(이전 모양)은 그대로 둔다', () => {
    const view = insightViewOf(
      {
        kind: 'job',
        job: {
          jobId: 'job-1',
          status: 'COMPLETED',
          traceId: 'run-top',
          result: { ...REAL_RESULT, traceId: 'run-inside' },
        },
      },
      true,
    );
    expect(view).toMatchObject({ kind: 'report', result: { traceId: 'run-inside' } });
  });

  it('고른 기록의 상세 결과에는 목록 기록의 traceId·generatedAt을 채운다', () => {
    const panel = resolveInsightPanelState(IDLE, {
      ...READY,
      selected: { status: 'ready', result: REAL_RESULT },
    });
    expect(panel).toMatchObject({
      kind: 'job',
      job: {
        traceId: LATEST.traceId,
        result: { traceId: LATEST.traceId, generatedAt: LATEST.generatedAt },
      },
    });
  });
});

describe('ROC-220 실패를 표본 부족(NO_DATA) / 그 외 두 갈래로 나눈다', () => {
  const GENERAL_FAILURE = '생성 중 오류가 발생했어요. 잠시 후 다시 시도해 주세요.';
  const failedJob = (error: AiError, traceId?: string): InsightPanelState => ({
    kind: 'job',
    job: { jobId: 'job-1', status: 'FAILED', ...(traceId && { traceId }), error },
  });

  it('작업 조회의 NO_DATA는 데이터 없음(표본 부족)이고 다시 만들 수 있다', () => {
    expect(insightViewOf(failedJob(MOCK_NO_DATA), true)).toEqual({
      kind: 'noData',
      canRetry: true,
    });
  });

  it('접수 거절(422 NO_DATA)도 같은 데이터 없음이다', () => {
    expect(insightViewOf({ kind: 'rejected', error: MOCK_NO_DATA }, true)).toEqual({
      kind: 'noData',
      canRetry: true,
    });
  });

  it('수집된 반응이 없어 요청 전부터 데이터 없음인 경우는 다시 만들 수 없다', () => {
    expect(insightViewOf({ kind: 'idle' }, false)).toEqual({ kind: 'noData' });
  });

  it('INSIGHT_FAILED는 서버 문구·코드를 쓰지 않고 일반 안내와 실행 ID만 담는다', () => {
    expect(insightViewOf(failedJob(MOCK_INSIGHT_FAILED, 'run-1'), true)).toEqual({
      kind: 'failed',
      message: GENERAL_FAILURE,
      traceId: 'run-1',
    });
  });

  it('이전 코드·모르는 코드의 작업 실패도 서버의 상세 원인 문구 대신 같은 일반 안내를 쓴다', () => {
    for (const code of ['INSIGHT_VALIDATION_FAILED', 'AI_UNAVAILABLE', 'SOMETHING_NEW']) {
      expect(
        insightViewOf(failedJob({ code, message: '인용 수치가 집계와 맞지 않아요.' }), true),
      ).toMatchObject({ kind: 'failed', message: GENERAL_FAILURE });
    }
  });

  it('error 없는 실패·검사 미통과 완료·모르는 상태도 같은 일반 안내다', () => {
    const noError: InsightPanelState = { kind: 'job', job: { jobId: 'j', status: 'FAILED' } };
    expect(insightViewOf(noError, true)).toMatchObject({
      kind: 'failed',
      message: GENERAL_FAILURE,
    });
    const unverified: InsightPanelState = {
      kind: 'job',
      job: {
        jobId: 'j',
        status: 'COMPLETED',
        result: {
          ...MOCK_INSIGHT_RESULT,
          checks: { ...MOCK_INSIGHT_RESULT.checks, numbers: 'fail' },
        },
      },
    };
    expect(insightViewOf(unverified, true)).toMatchObject({
      kind: 'failed',
      message: GENERAL_FAILURE,
    });
    const unknown = {
      kind: 'job',
      job: { jobId: 'j', status: 'WAITING' },
    } as unknown as InsightPanelState;
    expect(insightViewOf(unknown, true)).toMatchObject({
      kind: 'failed',
      message: GENERAL_FAILURE,
    });
  });

  it('폴링 상한(INSIGHT_POLL_TIMEOUT)은 기다림이 길었다는 자체 문구를 그대로 쓴다', () => {
    const message = '생성이 오래 걸리고 있어요. 잠시 후 다시 시도해 주세요.';
    expect(insightViewOf(failedJob({ code: 'INSIGHT_POLL_TIMEOUT', message }), true)).toMatchObject(
      { kind: 'failed', message },
    );
  });

  it('접수 거절·조회 요청 실패(429·5xx·연결 실패)는 요청 단계 문구를 그대로 쓴다', () => {
    const error: AiError = {
      code: 'NETWORK_ERROR',
      message: '서버와 연결하지 못했어요. 잠시 후 다시 시도해 주세요.',
    };
    expect(insightViewOf({ kind: 'rejected', error }, true)).toMatchObject({
      kind: 'failed',
      message: error.message,
    });
  });

  it('예산 상한은 이번 분리 대상이 아니라 일시 중단 안내 그대로다', () => {
    expect(insightViewOf({ kind: 'rejected', error: MOCK_BUDGET_EXCEEDED }, true)).toEqual({
      kind: 'paused',
      message: MOCK_BUDGET_EXCEEDED.message,
    });
  });
});
