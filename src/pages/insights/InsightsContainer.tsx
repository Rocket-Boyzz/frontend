import { useProductMetrics } from '../dashboard/useProductMetrics';
import { InsightsTab } from './InsightsTab';
import { useMockInsightJob } from './useMockInsightJob';

/**
 * SCR-023 AI 인사이트 탭 연결(ROC-61). 상품·기간·지표는 대시보드와 같은 목 조회(useProductMetrics)를 쓰고,
 * 리포트 작업은 상태만 흉내 낸다(useMockInsightJob). 인사이트 연동은 ROC-62, 재시도 연동은 ROC-63·64.
 * 이 탭에는 추이 단위 선택이 없어 지표는 주별로 조회한다(한 줄 요약·판정은 단위와 상관없다).
 */
export function InsightsContainer() {
  const selection = useProductMetrics('week');
  const insight = useMockInsightJob(selection.productId, selection.periodId);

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
      onCreateInsight={insight.start}
      onRetryInsight={insight.start}
    />
  );
}
