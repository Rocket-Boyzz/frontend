import { useState } from 'react';
import type { TrendUnit } from './dashboardTypes';
import { DemandDashboard } from './DemandDashboard';
import { useProductMetrics } from './useProductMetrics';

/**
 * SCR-023 수요 검증 대시보드 연결(ROC-53). 상품·기간·지표 조회는 useProductMetrics에 있다.
 * 지표는 실제 API(ROC-58)이고, 상품 목록과 기간 선택지만 아직 목이다(ROC-54).
 * 상품 목록을 처음 불러오는 동안은 화면 전체 자리표시, 조건을 바꿔 다시 불러오는 동안은 지표 자리만 자리표시다.
 */
export function DemandDashboardContainer() {
  const [unit, setUnit] = useState<TrendUnit>('week');
  const selection = useProductMetrics(unit);

  return (
    <DemandDashboard
      products={selection.products}
      selectedProductId={selection.productId}
      onProductChange={selection.changeProduct}
      periods={selection.periods}
      selectedPeriodId={selection.periodId}
      onPeriodChange={selection.changePeriod}
      unit={unit}
      onUnitChange={setUnit}
      metrics={selection.metrics}
      isLoading={selection.isLoading}
      isMetricsLoading={selection.isMetricsLoading}
      error={selection.error}
      onRetry={selection.retry}
    />
  );
}
