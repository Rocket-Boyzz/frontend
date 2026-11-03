import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { DEFAULT_PERIOD_ID, periodOptions } from './dashboardPeriods';
import type { DashboardPeriod, TrendUnit } from './dashboardTypes';
import { fetchMockCompanyProducts, fetchMockProductMetrics, MOCK_TODAY } from './dashboardMocks';
import { DemandDashboard } from './DemandDashboard';

/**
 * SCR-023 수요 검증 대시보드 연결(ROC-53). API를 부르지 않고 목 조회 함수로 그린다. 아래를 실제 연동으로 바꾼다.
 * - 상품 목록: GET /company/products (BE-API §7) — 처음 불러오는 동안은 화면 전체 자리표시
 * - 지표: GET /company/products/{productId}/metrics?from&to&unit (BE-API §10) — 조건을 바꿔 다시 불러오는 동안은 지표 자리만 자리표시
 * - 기간 선택지: 고른 상품의 운영 기간(진열일 ~ 오늘 또는 내린 날) 안에서 만든다(지표 정의 3.1·3.2).
 *   상품을 바꾸면 그 상품의 운영 기간 전체(기본값)로 돌아간다. 목은 MOCK_TODAY를 오늘로 쓴다.
 */
export function DemandDashboardContainer() {
  const [pickedProductId, setPickedProductId] = useState<string>();
  const [periodId, setPeriodId] = useState(DEFAULT_PERIOD_ID);
  const [unit, setUnit] = useState<TrendUnit>('week');

  const productsQuery = useQuery({
    queryKey: ['company', 'products'],
    queryFn: fetchMockCompanyProducts,
  });
  const products = productsQuery.data ?? [];
  const product = products.find((item) => item.id === pickedProductId) ?? products[0];
  const productId = product?.id;
  const periods = useMemo(
    () => (product ? periodOptions(product.listedAt, MOCK_TODAY) : []),
    [product],
  );
  const period = periods.find((item) => item.id === periodId) ?? periods[0];

  const changeProduct = (id: string) => {
    setPickedProductId(id);
    setPeriodId(DEFAULT_PERIOD_ID);
  };

  const metricsQuery = useQuery({
    queryKey: ['company', 'products', productId, 'metrics', period?.from, period?.to, unit],
    queryFn: () => fetchMockProductMetrics(productId as string, period as DashboardPeriod, unit),
    enabled: productId !== undefined && period !== undefined,
  });

  return (
    <DemandDashboard
      products={products}
      selectedProductId={productId}
      onProductChange={changeProduct}
      periods={periods}
      selectedPeriodId={period?.id ?? DEFAULT_PERIOD_ID}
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
