import type {
  ProductMetrics,
  SegmentMetric,
  TrendPoint,
  TrendUnit,
} from '../pages/dashboard/dashboardTypes';
import { unexpectedResponseError } from './apiError';
import { getJson } from './client';

/*
 * 기업 대시보드 상품 지표 API(백엔드 API 명세 §10, backend develop ProductMetricsController·ProductMetricsResponse 기준).
 * 기업만 부른다(소비자·운영자는 403 FORBIDDEN).
 * 오류: 404 PRODUCT_NOT_FOUND, 403 FORBIDDEN_COMPANY(다른 기업 상품·기업과 연결되지 않은 기존 상품),
 * 400 INVALID_RANGE(날짜 형식·순서), 400 INVALID_INPUT(unit).
 *
 * 응답 규칙(backend ADR dashboard-core-metrics·trend·segments·small-sample):
 * - 비율은 JSON 숫자(소수 셋째 자리 HALF_UP)이고 분모(고유 조회자)가 0이면 null이다. 화면이 다시 반올림하지 않는다.
 *   core.conversionRate·segments[].rate는 1을 넘을 수 있고(조회 범위 밖에서 조회한 구매자), 추이 칸 전환율만 0~1이다.
 * - 데이터 없음이면 core는 모두 0(smallSample true), conversionRate null, trend 빈 배열, segments는 빈 배열 세 개다.
 *   그 밖에는 고객군이 5·2·10칸으로 고정이고 0명 칸도 빠지지 않는다.
 * - range는 서버가 실제 계산한 기간이라 요청과 다를 수 있다(운영 기간과 겹치는 부분만).
 * - proposed(ADR-040 서버 판정)는 아직 서버 응답에 없어 읽지 않는다. 생기면 모양을 확인해 여기서 옮긴다.
 */

export const COMPANY_PRODUCTS_PATH = '/company/products';

/** 기업이 아닌 계정(소비자·운영자)의 403 오류 코드. */
export const METRICS_FORBIDDEN_CODE = 'FORBIDDEN';
/** 다른 기업의 상품·기업과 연결되지 않은 기존 상품의 403 오류 코드. */
export const METRICS_FORBIDDEN_COMPANY_CODE = 'FORBIDDEN_COMPANY';
/** 없는 상품의 404 오류 코드. */
export const METRICS_PRODUCT_NOT_FOUND_CODE = 'PRODUCT_NOT_FOUND';
/** 날짜 형식·순서 오류의 400 오류 코드. */
export const METRICS_INVALID_RANGE_CODE = 'INVALID_RANGE';
/** unit이 day·week가 아닐 때의 400 오류 코드(공통 코드). */
export const METRICS_INVALID_INPUT_CODE = 'INVALID_INPUT';

/** 지표 조회 조건. from·to는 YYYY-MM-DD(Asia/Seoul)이고 양 끝을 포함한다. */
export interface ProductMetricsQuery {
  from: string;
  to: string;
  unit: TrendUnit;
}

const DATE_FORMAT = /^\d{4}-\d{2}-\d{2}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function isCount(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0;
}

/**
 * 전환율·고객군 rate(고유 구매자 ÷ 고유 조회자). 1을 넘을 수 있다: 구매자는 조회 범위 밖에서 조회했어도 범위 안에서
 * 구매하면 세므로 구매자가 조회자보다 많을 수 있고, backend ConversionRate는 그 값(1.5, 10)을 그대로 준다.
 * 그래서 유한한 0 이상 수 또는 null만 확인한다.
 */
function isNullableRate(value: unknown): value is number | null {
  return value === null || (typeof value === 'number' && Number.isFinite(value) && value >= 0);
}

/**
 * 추이 칸 전환율. 칸의 조회자 중 전환한 사람만 세므로(backend TrendCells·ProductMetricsQuery TREND_SQL) 0~1이 보장된다.
 * 그래서 1 초과는 형식 오류로 본다.
 */
function isNullableTrendRatio(value: unknown): value is number | null {
  return isNullableRate(value) && (value === null || value <= 1);
}

function isTrendUnit(value: unknown): value is TrendUnit {
  return value === 'day' || value === 'week';
}

function isOptionalBoolean(value: unknown): value is boolean | undefined {
  return value === undefined || typeof value === 'boolean';
}

/** 칸 날짜 YYYY-MM-DD. 형식만 확인하고 달력 검증은 서버가 한다. */
function isDate(value: unknown): value is string {
  return typeof value === 'string' && DATE_FORMAT.test(value);
}

function readCore(value: unknown): ProductMetrics['core'] | null {
  if (
    !isRecord(value) ||
    !isCount(value.views) ||
    !isCount(value.purchases) ||
    !isCount(value.uniqueViewers) ||
    !isCount(value.uniqueBuyers) ||
    !isOptionalBoolean(value.smallSample)
  ) {
    return null;
  }
  return {
    views: value.views,
    purchases: value.purchases,
    uniqueViewers: value.uniqueViewers,
    uniqueBuyers: value.uniqueBuyers,
    smallSample: value.smallSample,
  };
}

function readTrendPoint(value: unknown): TrendPoint | null {
  if (
    !isRecord(value) ||
    !isDate(value.period) ||
    !isCount(value.views) ||
    !isCount(value.purchases) ||
    !isCount(value.uniqueViewers) ||
    !isCount(value.uniqueBuyers) ||
    !isNullableTrendRatio(value.conversionRate) ||
    !(value.days === undefined || isCount(value.days)) ||
    !isOptionalBoolean(value.smallSample)
  ) {
    return null;
  }
  return {
    period: value.period,
    days: value.days,
    views: value.views,
    purchases: value.purchases,
    uniqueViewers: value.uniqueViewers,
    uniqueBuyers: value.uniqueBuyers,
    conversionRate: value.conversionRate,
    smallSample: value.smallSample,
  };
}

function readSegment(value: unknown): SegmentMetric | null {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value.group) ||
    !isCount(value.uniqueViewers) ||
    !isCount(value.uniqueBuyers) ||
    !isNullableRate(value.rate) ||
    typeof value.smallSample !== 'boolean'
  ) {
    return null;
  }
  return {
    group: value.group,
    uniqueViewers: value.uniqueViewers,
    uniqueBuyers: value.uniqueBuyers,
    rate: value.rate,
    smallSample: value.smallSample,
  };
}

/** 배열의 모든 항목이 읽히면 그 목록, 하나라도 모양이 다르면 null. */
function readList<T>(value: unknown, read: (item: unknown) => T | null): T[] | null {
  if (!Array.isArray(value)) return null;
  const items = value.map(read);
  return items.every((item): item is T => item !== null) ? items : null;
}

function readSegments(value: unknown): ProductMetrics['segments'] | null {
  if (!isRecord(value)) return null;
  const ageGroup = readList(value.ageGroup, readSegment);
  const gender = readList(value.gender, readSegment);
  const ageGroupGender = readList(value.ageGroupGender, readSegment);
  if (!ageGroup || !gender || !ageGroupGender) return null;
  return { ageGroup, gender, ageGroupGender };
}

/** 응답을 화면 타입으로 옮긴다. 모양이 약속과 다르면 UNEXPECTED_RESPONSE 오류를 던진다. */
export function parseProductMetrics(data: unknown, status: number): ProductMetrics {
  if (!isRecord(data) || !isNonEmptyString(data.productId)) throw unexpectedResponseError(status);
  const { range, collection } = data;
  const core = readCore(data.core);
  const trend = readList(data.trend, readTrendPoint);
  const segments = readSegments(data.segments);
  if (
    !isRecord(range) ||
    !isDate(range.from) ||
    !isDate(range.to) ||
    !isTrendUnit(range.unit) ||
    !isNonEmptyString(range.timezone) ||
    !isRecord(collection) ||
    !isNonEmptyString(collection.listedAt) ||
    !Number.isFinite(Date.parse(collection.listedAt)) ||
    !isNonEmptyString(collection.basis) ||
    !core ||
    // 분모가 0이면 키는 있고 값이 null이다. 키가 없으면 형식 오류로 본다.
    !('conversionRate' in data) ||
    !isNullableRate(data.conversionRate) ||
    !trend ||
    !segments
  ) {
    throw unexpectedResponseError(status);
  }
  return {
    productId: data.productId,
    range: { from: range.from, to: range.to, unit: range.unit, timezone: range.timezone },
    collection: { listedAt: collection.listedAt, basis: collection.basis },
    core,
    conversionRate: data.conversionRate,
    trend,
    segments,
  };
}

/** `/company/products/{id}/metrics?from&to&unit`. */
export function productMetricsPath(productId: string, { from, to, unit }: ProductMetricsQuery) {
  const params = new URLSearchParams({ from, to, unit });
  return `${COMPANY_PRODUCTS_PATH}/${encodeURIComponent(productId)}/metrics?${params.toString()}`;
}

/**
 * 자사 상품의 핵심 지표·추이·고객군을 조회한다.
 * @param signal 조건을 바꾸면 앞선 요청을 취소하는 데 쓴다(TanStack Query의 signal)
 */
export function getProductMetrics(
  productId: string,
  query: ProductMetricsQuery,
  signal?: AbortSignal,
): Promise<ProductMetrics> {
  return getJson(productMetricsPath(productId, query), parseProductMetrics, { signal });
}
