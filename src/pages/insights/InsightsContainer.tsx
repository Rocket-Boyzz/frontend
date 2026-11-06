import { useState } from 'react';
import { useProductMetrics } from '../dashboard/useProductMetrics';
import { isInsightVerified } from './insightFormat';
import { createMockInsightApi, createMockInsightHistoryApi } from './insightMocks';
import { InsightsTab } from './InsightsTab';
import { type InsightHistoryApi, useInsightHistory } from './useInsightHistory';
import { type InsightJobApi, useInsightJob } from './useInsightJob';

export interface InsightsContainerProps {
  /** 인사이트 접수·작업 조회. 없으면 목(createMockInsightApi)을 쓴다. 연동(ROC-62) 때 실제 API를 넘긴다. */
  insightApi?: InsightJobApi;
  /**
   * 생성 기록 목록·상세(ROC-229, 명세 미반영·제안 중). 없으면 목(createMockInsightHistoryApi)을 쓴다.
   * backend 작업이 등록되고 경로가 정해지면 실제 API를 넘긴다.
   */
  insightHistoryApi?: InsightHistoryApi;
}

/**
 * SCR-023 AI 인사이트 탭 연결(ROC-61, ROC-229). 상품 목록·기간·지표는 대시보드와 같은 조회(useProductMetrics, 모두 실제 API)를 쓰고,
 * 리포트는 고른 상품·기간의 생성 기록(useInsightHistory)에서 최신 결과를 보이며, 새로 만들기는 접수(202 + jobId) → 2초 간격 작업 조회
 * 흐름(useInsightJob)을 목 API로 돌린다. 검사를 통과해 완료된 결과는 생성 기록 맨 앞에 넣고 고른다.
 * 인사이트 연동은 ROC-62, 재시도 연동은 ROC-63·64. 이 탭에는 추이 단위 선택이 없어 지표는 주별로 조회한다.
 */
export function InsightsContainer({ insightApi, insightHistoryApi }: InsightsContainerProps) {
  const [mockApi] = useState(createMockInsightApi);
  const [mockHistoryApi] = useState(() => createMockInsightHistoryApi());
  const selection = useProductMetrics('week');
  const period = selection.periods.find((item) => item.id === selection.periodId);
  const history = useInsightHistory(
    insightHistoryApi ?? mockHistoryApi,
    selection.productId,
    period,
  );
  const insight = useInsightJob(
    insightApi ?? mockApi,
    selection.productId,
    period,
    (target, job) => {
      const { result } = job;
      // 실패한 생성(검사 미통과 포함)은 저장하지 않으므로 기록에 넣지 않는다.
      if (!result || !isInsightVerified(result)) return;
      // 저장된 기록 id는 아직 작업 응답에 없어(명세 미반영) 작업 id로 대신한다.
      // 연동 때는 완료 응답에서 저장된 기록 id를 받거나, 완료 뒤 목록을 다시 불러 실제 id로 맞춰야 한다(둘 중 하나는 꼭 필요).
      const generatedAt = result.generatedAt ?? new Date().toISOString();
      history.add(target, { id: job.jobId, generatedAt, traceId: result.traceId }, result);
    },
  );

  return (
    <InsightsTab
      products={selection.products}
      selectedProductId={selection.productId}
      onProductChange={selection.changeProduct}
      periods={selection.periods}
      selectedPeriodId={selection.periodId}
      onPeriodChange={selection.changePeriod}
      metrics={selection.metrics}
      isLoading={selection.isLoading}
      isMetricsLoading={selection.isMetricsLoading}
      error={selection.error}
      onRetry={selection.retry}
      insight={insight.state}
      onCreateInsight={() => void insight.start()}
      onRetryInsight={() => void insight.start()}
      history={history}
    />
  );
}
