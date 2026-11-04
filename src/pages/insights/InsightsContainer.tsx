import { useState } from 'react';
import { useProductMetrics } from '../dashboard/useProductMetrics';
import { createMockInsightApi } from './insightMocks';
import { InsightsTab } from './InsightsTab';
import { type InsightJobApi, useInsightJob } from './useInsightJob';

export interface InsightsContainerProps {
  /** 인사이트 접수·작업 조회. 없으면 목(createMockInsightApi)을 쓴다. 연동(ROC-62) 때 실제 API를 넘긴다. */
  insightApi?: InsightJobApi;
}

/**
 * SCR-023 AI 인사이트 탭 연결(ROC-61). 상품·기간·지표는 대시보드와 같은 조회(useProductMetrics, 지표는 실제 API·상품 목록은 목)를 쓰고,
 * 리포트는 접수(202 + jobId) → 2초 간격 작업 조회 흐름(useInsightJob)을 목 API로 돌린다.
 * 인사이트 연동은 ROC-62, 재시도 연동은 ROC-63·64. 이 탭에는 추이 단위 선택이 없어 지표는 주별로 조회한다.
 */
export function InsightsContainer({ insightApi }: InsightsContainerProps) {
  const [mockApi] = useState(createMockInsightApi);
  const selection = useProductMetrics('week');
  const period = selection.periods.find((item) => item.id === selection.periodId);
  const insight = useInsightJob(insightApi ?? mockApi, selection.productId, period);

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
    />
  );
}
