import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { getProductMetrics } from '../../api/productMetrics';
import { DEFAULT_PERIOD_ID, periodOptions } from './dashboardPeriods';
import { toMetricsLoadError } from './metricsLoadError';
import type { DashboardPeriod, TrendUnit } from './dashboardTypes';
import { fetchMockCompanyProducts, MOCK_TODAY } from './dashboardMocks';

/**
 * 기업 상품 선택·기간 선택·지표 조회(ROC-53·58). 수요 검증 대시보드와 AI 인사이트 탭(ROC-61)이 같이 쓴다.
 * 지표는 실제 API(GET /company/products/{productId}/metrics?from&to&unit, BE-API §10)로 조회한다.
 * 상품 목록과 기간 선택지는 아직 목이다. 아래를 실제 연동(ROC-54)으로 바꾼다.
 * - 상품 목록: GET /company/products (BE-API §7, backend에 아직 없음). 목 상품 id는 서버에 없어 지표 조회가 404 PRODUCT_NOT_FOUND다.
 * - 기간 선택지: 고른 상품의 운영 기간(진열일 ~ 오늘 또는 내린 날) 안에서 만든다(지표 정의 3.1·3.2).
 *   상품을 바꾸면 그 상품의 운영 기간 전체(기본값)로 돌아간다. 목은 MOCK_TODAY를 오늘로 쓴다.
 *   서버는 요청 기간을 운영 기간과 겹치는 부분만 계산해 range로 돌려주므로 화면은 응답 range를 따른다.
 */
export function useProductMetrics(unit: TrendUnit) {
  const [pickedProductId, setPickedProductId] = useState<string>();
  const [periodId, setPeriodId] = useState(DEFAULT_PERIOD_ID);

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
    queryFn: ({ signal }) => {
      const { from, to } = period as DashboardPeriod;
      return getProductMetrics(productId as string, { from, to, unit }, signal);
    },
    enabled: productId !== undefined && period !== undefined,
  });

  const metricsError = metricsQuery.isError ? toMetricsLoadError(metricsQuery.error) : undefined;

  return {
    products,
    productId,
    changeProduct,
    periods,
    periodId: period?.id ?? DEFAULT_PERIOD_ID,
    changePeriod: setPeriodId,
    metrics: metricsQuery.data,
    isLoading: productsQuery.isPending,
    isMetricsLoading: productId !== undefined && metricsQuery.isPending,
    error: productsQuery.isError ? {} : metricsError?.error,
    /** 다시 시도. 접근 권한이 없는 상품(403)은 다시 보내도 같아 없다. */
    retry:
      productsQuery.isError || metricsError?.canRetry
        ? () => {
            if (productsQuery.isError) void productsQuery.refetch();
            else void metricsQuery.refetch();
          }
        : undefined,
  };
}
