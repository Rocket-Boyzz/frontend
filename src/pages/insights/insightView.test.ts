import { describe, expect, it } from 'vitest';
import { MOCK_INSIGHT_HISTORY, MOCK_INSIGHT_RESULT, MOCK_VALIDATION_FAILED } from './insightMocks';
import type { InsightPanelState } from './insightTypes';
import { type HistoryForPanel, resolveInsightPanelState } from './insightView';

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

  it('생성 중·실패는 기록이 있어도 작업 상태를 보인다', () => {
    const running: InsightPanelState = {
      kind: 'job',
      job: { jobId: 'job-9', status: 'RUNNING' },
    };
    const failed: InsightPanelState = {
      kind: 'job',
      job: { jobId: 'job-9', status: 'FAILED', error: MOCK_VALIDATION_FAILED },
    };
    expect(resolveInsightPanelState({ kind: 'submitting' }, READY)).toEqual({
      kind: 'submitting',
    });
    expect(resolveInsightPanelState(running, READY)).toBe(running);
    expect(resolveInsightPanelState(failed, READY)).toBe(failed);
  });

  it('검사를 통과해 완료된 작업은 기록 맨 앞에 들어가므로 기록에서 고른 결과를 보이고, 통과하지 못한 완료는 작업 상태(실패)다', () => {
    const done: InsightPanelState = {
      kind: 'job',
      job: { jobId: 'job-9', status: 'COMPLETED', result: MOCK_INSIGHT_RESULT },
    };
    expect(resolveInsightPanelState(done, READY)).toMatchObject({
      kind: 'job',
      job: { jobId: LATEST.id },
    });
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
    expect(resolveInsightPanelState(unverified, READY)).toBe(unverified);
  });
});
