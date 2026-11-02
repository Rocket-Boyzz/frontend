import { useState } from 'react';
import type { TrendUnit } from './dashboardTypes';
import {
  MOCK_COMPANY_PRODUCTS,
  MOCK_DASHBOARD_PERIODS,
  mockProductMetrics,
} from './dashboardMocks';
import { DemandDashboard } from './DemandDashboard';

/**
 * SCR-023 수요 검증 대시보드 연결(ROC-53). API를 부르지 않고 목데이터로 그린다. 아래를 실제 연동으로 바꾼다.
 * - 상품 목록: GET /company/products (BE-API §7)
 * - 지표: GET /company/products/{productId}/metrics?from&to&unit (BE-API §10). 로딩·오류는 isLoading·error로 넘긴다.
 * - 기간 선택지: 진열일(collection.listedAt)부터 오늘까지에서 만든다(정해지지 않아 목 기간을 쓴다).
 */
export function DemandDashboardContainer() {
  const products = MOCK_COMPANY_PRODUCTS;
  const periods = MOCK_DASHBOARD_PERIODS;
  const [productId, setProductId] = useState<string | undefined>(products[0]?.id);
  const [periodId, setPeriodId] = useState(periods[0].id);
  const [unit, setUnit] = useState<TrendUnit>('week');

  const period = periods.find((item) => item.id === periodId) ?? periods[0];
  const metrics = productId === undefined ? undefined : mockProductMetrics(productId, period, unit);

  return (
    <DemandDashboard
      products={products}
      selectedProductId={productId}
      onProductChange={setProductId}
      periods={periods}
      selectedPeriodId={period.id}
      onPeriodChange={setPeriodId}
      unit={unit}
      onUnitChange={setUnit}
      metrics={metrics}
    />
  );
}
