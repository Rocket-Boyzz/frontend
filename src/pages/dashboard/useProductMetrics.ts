import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { getProductMetrics } from '../../api/productMetrics';
import {
  BIZ_ADMIN_PERIOD_PARAM,
  BIZ_ADMIN_PRODUCT_PARAM,
  bizAdminSelectionOf,
} from '../biz/bizAdminTabs';
import { DEFAULT_PERIOD_ID, productPeriodOptions, todaySeoul } from './dashboardPeriods';
import { toMetricsLoadError } from './metricsLoadError';
import type { DashboardPeriod, TrendUnit } from './dashboardTypes';
import { useCompanyProducts } from './useCompanyProducts';

/**
 * 기업 상품 선택·기간 선택·지표 조회(ROC-53·54·58). 수요 검증 대시보드와 AI 인사이트 탭(ROC-61)이 같이 쓴다.
 * - 상품 목록: GET /company/products(BE-API §7, ROC-54). 진열 중·내린 상품이 함께 오고 내린 상품도 지표를 본다(FR-048).
 *   처음에는 목록의 첫 상품(최근 진열)을 고른다. 목록 조회가 실패하면 오류와 다시 시도를, 비어 있으면 빈 상태를 보인다.
 * - 기간 선택지: 고른 상품의 운영 기간(진열일 ~ 오늘, 내린 상품은 내린 날, 모두 Asia/Seoul) 안에서 만든다(지표 정의 3.1·3.2).
 *   상품을 바꾸면 그 상품의 운영 기간 전체(기본값)로 돌아간다. 서버는 요청 기간을 운영 기간과 겹치는 부분만 계산해
 *   range로 돌려주므로 화면은 응답 range를 따른다.
 * - 지표: GET /company/products/{productId}/metrics?from&to&unit(BE-API §10, ROC-58).
 * - 고른 상품·기간은 주소(?product=&period=)가 갖는다(ROC-64). 인사이트에서 대시보드로 옮겨도, 새로고침·뒤로 가기에도 그대로다.
 *   목록에 없는 값이 오면 위 기본값으로 떨어진다. 고를 때는 기록(history)을 쌓지 않고 바꾼다(replace).
 */
export function useProductMetrics(unit: TrendUnit) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { productId: pickedProductId, periodId = DEFAULT_PERIOD_ID } =
    bizAdminSelectionOf(searchParams);

  const productsQuery = useCompanyProducts();
  const products = useMemo(() => productsQuery.data ?? [], [productsQuery.data]);
  const product = products.find((item) => item.id === pickedProductId) ?? products[0];
  const productId = product?.id;
  // 오늘은 렌더마다 읽는다. 자정(Asia/Seoul)이 지나면 다음 렌더부터 새 날짜로 선택지가 바뀐다.
  const today = todaySeoul();
  const periods = useMemo(
    () => (product ? productPeriodOptions(product, today) : []),
    [product, today],
  );
  const period = periods.find((item) => item.id === periodId) ?? periods[0];

  // 상품을 바꾸면 기간은 기본값으로 돌아가므로 주소에서 뺀다. 탭(?tab=)처럼 다른 검색어는 그대로 둔다.
  const changeProduct = (id: string) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set(BIZ_ADMIN_PRODUCT_PARAM, id);
        next.delete(BIZ_ADMIN_PERIOD_PARAM);
        return next;
      },
      { replace: true },
    );
  };
  const changePeriod = (id: string) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set(BIZ_ADMIN_PERIOD_PARAM, id);
        return next;
      },
      { replace: true },
    );
  };

  const metricsQuery = useQuery({
    queryKey: ['company', 'products', productId, 'metrics', period?.from, period?.to, unit],
    queryFn: ({ signal }) => {
      const { from, to } = period as DashboardPeriod;
      return getProductMetrics(productId as string, { from, to, unit }, signal);
    },
    enabled: productId !== undefined && period !== undefined,
  });

  // 받아 둔 목록이 있으면 다시 받기에 실패해도(창 포커스 등) 그 목록을 그대로 쓴다. 목록이 없을 때만 목록 오류다.
  const productsError =
    productsQuery.isError && !productsQuery.data
      ? toMetricsLoadError(productsQuery.error)
      : undefined;
  const metricsError = metricsQuery.isError ? toMetricsLoadError(metricsQuery.error) : undefined;
  const loadError = productsError ?? metricsError;

  return {
    products,
    productId,
    changeProduct,
    periods,
    periodId: period?.id ?? DEFAULT_PERIOD_ID,
    changePeriod,
    metrics: metricsQuery.data,
    isLoading: productsQuery.isPending,
    isMetricsLoading: productId !== undefined && metricsQuery.isPending,
    error: loadError?.error,
    /** 다시 시도. 접근 권한이 없는 상품·정지 기업(403)은 다시 보내도 같아 없다. */
    retry: loadError?.canRetry
      ? () => {
          if (productsError) void productsQuery.refetch();
          else void metricsQuery.refetch();
        }
      : undefined,
  };
}
