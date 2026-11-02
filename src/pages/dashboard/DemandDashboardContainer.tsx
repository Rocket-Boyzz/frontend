import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import type { TrendUnit } from './dashboardTypes';
import {
  fetchMockCompanyProducts,
  fetchMockProductMetrics,
  MOCK_DASHBOARD_PERIODS,
} from './dashboardMocks';
import { DemandDashboard } from './DemandDashboard';

/**
 * SCR-023 수요 검증 대시보드 연결(ROC-53). API를 부르지 않고 목 조회 함수로 그린다. 아래를 실제 연동으로 바꾼다.
 * - 상품 목록: GET /company/products (BE-API §7) — 처음 불러오는 동안은 화면 전체 자리표시
 * - 지표: GET /company/products/{productId}/metrics?from&to&unit (BE-API §10) — 조건을 바꿔 다시 불러오는 동안은 지표 자리만 자리표시
 * - 기간 선택지: 진열일(collection.listedAt)부터 오늘까지에서 만든다(정해지지 않아 목 기간을 쓴다).
 */
export function DemandDashboardContainer() {
  const periods = MOCK_DASHBOARD_PERIODS;
  const [pickedProductId, setPickedProductId] = useState<string>();
  const [periodId, setPeriodId] = useState(periods[0].id);
  const [unit, setUnit] = useState<TrendUnit>('week');

  const productsQuery = useQuery({
    queryKey: ['company', 'products'],
    queryFn: fetchMockCompanyProducts,
  });
  const products = productsQuery.data ?? [];
  const productId = pickedProductId ?? products[0]?.id;
  const period = periods.find((item) => item.id === periodId) ?? periods[0];

  const metricsQuery = useQuery({
    queryKey: ['company', 'products', productId, 'metrics', period.from, period.to, unit],
    queryFn: () => fetchMockProductMetrics(productId as string, period, unit),
    enabled: productId !== undefined,
  });

  return (
    <DemandDashboard
      products={products}
      selectedProductId={productId}
      onProductChange={setPickedProductId}
      periods={periods}
      selectedPeriodId={period.id}
      onPeriodChange={setPeriodId}
      unit={unit}
      onUnitChange={setUnit}
      metrics={metricsQuery.data ?? undefined}
      isLoading={productsQuery.isPending}
      isMetricsLoading={productId !== undefined && metricsQuery.isPending}
      error={productsQuery.isError || metricsQuery.isError ? {} : undefined}
      onRetry={() => {
        if (productsQuery.isError) void productsQuery.refetch();
        else void metricsQuery.refetch();
      }}
    />
  );
}
