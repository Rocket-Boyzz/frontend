import { METRICS_PRODUCT_NOT_FOUND_CODE } from '../api/productMetrics';
import {
  MOCK_COMPANY_PRODUCTS,
  MOCK_TODAY,
  mockProductMetrics,
} from '../pages/dashboard/dashboardMocks';
import { periodOptions } from '../pages/dashboard/dashboardPeriods';
import type { ProductMetrics, TrendUnit } from '../pages/dashboard/dashboardTypes';
import { errorBody, mockApi, type MockApiCall, type MockApiReply } from './mockApi';

const METRICS_URL = /^\/company\/products\/([^/]+)\/metrics\?(.*)$/;

/** 지표 요청의 상품 id와 조건. 지표 요청이 아니면 null. */
export function parseMetricsCall(call: MockApiCall) {
  const match = METRICS_URL.exec(call.url);
  if (call.method !== 'GET' || !match) return null;
  const params = new URLSearchParams(match[2]);
  return {
    productId: decodeURIComponent(match[1]),
    from: params.get('from') ?? '',
    to: params.get('to') ?? '',
    unit: params.get('unit') as TrendUnit,
  };
}

/**
 * 서버가 보낼 모양의 지표 응답 본문. 목 지표에서 서버에 아직 없는 proposed를 빼고 JSON을 거쳐 값만 남긴다.
 * 요청 기간이 그 상품의 기간 선택지(전체·최근 2주·최근 1주)와 같으면 그 기간의 목 값이고, 아니면 없는 기간이라 undefined다.
 */
export function metricsWireBody(
  productId: string,
  from: string,
  to: string,
  unit: TrendUnit,
): ProductMetrics | undefined {
  const product = MOCK_COMPANY_PRODUCTS.find((item) => item.id === productId);
  if (!product) return undefined;
  const period = periodOptions(product.listedAt, MOCK_TODAY).find(
    (item) => item.from === from && item.to === to,
  );
  const metrics = period && mockProductMetrics(productId, period, unit);
  if (!metrics) return undefined;
  const wire = JSON.parse(JSON.stringify(metrics)) as ProductMetrics;
  delete wire.proposed;
  return wire;
}

/**
 * 대시보드 지표 가짜 서버. 목 상품 id의 지표를 돌려주고, 없는 상품·기간은 404 PRODUCT_NOT_FOUND다.
 * override가 응답을 돌려주면 그것을 쓴다(오류·특정 본문 시나리오).
 */
export function serveDashboardMetrics(
  override?: (
    request: NonNullable<ReturnType<typeof parseMetricsCall>>,
    call: MockApiCall,
  ) => MockApiReply | undefined,
) {
  return mockApi((call) => {
    const request = parseMetricsCall(call);
    if (!request) throw new Error(`예상하지 못한 요청: ${call.method} ${call.url}`);
    const overridden = override?.(request, call);
    if (overridden) return overridden;
    const body = metricsWireBody(request.productId, request.from, request.to, request.unit);
    return body
      ? { status: 200, data: body }
      : {
          status: 404,
          data: errorBody(METRICS_PRODUCT_NOT_FOUND_CODE, '상품을 찾을 수 없습니다.'),
        };
  });
}
