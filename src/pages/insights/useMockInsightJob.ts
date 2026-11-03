import { useEffect, useRef, useState } from 'react';
import { createUuidV4 } from '../../utils/uuid';
import { MOCK_RUNNING_TRACE_ID, mockFinishedInsightJob } from './insightMocks';
import type { InsightPanelState } from './insightTypes';

/**
 * 목 작업 상태가 바뀌는 간격. 실제 화면은 GET /api/v1/ai-jobs/{jobId}를 2초 간격으로 조회한다(ADR-013, 제안값).
 * 목은 접수(CREATED) → 2초 뒤 RUNNING → 4초 더 지나 COMPLETED·FAILED로 바꾼다.
 */
export const MOCK_INSIGHT_STEP_MS = 2000;

const IDLE: InsightPanelState = { kind: 'idle' };

/**
 * AI 인사이트 작업 흉내(ROC-61). API를 부르지 않는다. 인사이트 연동(ROC-62) 때 접수·폴링 훅으로 바꾼다.
 * 리포트는 상품·기간마다 따로라, 고른 상품·기간이 바뀌면 그 조합은 요청 전으로 보인다.
 */
export function useMockInsightJob(productId: string | undefined, periodId: string) {
  const key = `${productId}|${periodId}`;
  const [entry, setEntry] = useState<{ key: string; state: InsightPanelState }>();
  // 같은 배열을 계속 써서 언마운트 정리에서 남은 타이머를 모두 지운다.
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => timers.splice(0).forEach(clearTimeout);
  }, []);

  const start = () => {
    if (productId === undefined) return;
    timersRef.current.splice(0).forEach(clearTimeout);
    const jobId = createUuidV4();
    const set = (state: InsightPanelState) => setEntry({ key, state });
    set({ kind: 'job', job: { jobId, type: 'insight', status: 'CREATED' } });
    timersRef.current.push(
      setTimeout(
        () =>
          set({
            kind: 'job',
            job: { jobId, type: 'insight', status: 'RUNNING', traceId: MOCK_RUNNING_TRACE_ID },
          }),
        MOCK_INSIGHT_STEP_MS,
      ),
      setTimeout(
        () => set({ kind: 'job', job: mockFinishedInsightJob(jobId, productId) }),
        MOCK_INSIGHT_STEP_MS * 3,
      ),
    );
  };

  return { state: entry?.key === key ? entry.state : IDLE, start };
}
