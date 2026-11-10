/*
 * 지표 응답(productMetrics.ts·productMetricsProposed.ts)이 함께 쓰는 값 확인 함수.
 * 외부에서 온 값은 unknown으로 받아 여기서 모양을 확인한 뒤에만 화면 타입으로 옮긴다.
 */

const DATE_FORMAT = /^\d{4}-\d{2}-\d{2}$/;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

/** 0 이상의 안전한 정수(사람 수·건수). */
export function isCount(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0;
}

/**
 * 전환율·고객군 rate(고유 구매자 ÷ 고유 조회자). 1을 넘을 수 있다: 구매자는 조회 범위 밖에서 조회했어도 범위 안에서
 * 구매하면 세므로 구매자가 조회자보다 많을 수 있고, backend ConversionRate는 그 값(1.5, 10)을 그대로 준다.
 * 그래서 유한한 0 이상 수 또는 null만 확인한다.
 */
export function isNullableRate(value: unknown): value is number | null {
  return value === null || (typeof value === 'number' && Number.isFinite(value) && value >= 0);
}

/** 칸 날짜 YYYY-MM-DD. 형식만 확인하고 달력 검증은 서버가 한다. */
export function isDate(value: unknown): value is string {
  return typeof value === 'string' && DATE_FORMAT.test(value);
}

/** 윌슨 구간처럼 항상 0~1인 비율. */
export function isUnitRatio(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1;
}

/** 배열의 모든 항목이 읽히면 그 목록, 하나라도 모양이 다르면 null. */
export function readList<T>(value: unknown, read: (item: unknown) => T | null): T[] | null {
  if (!Array.isArray(value)) return null;
  const items = value.map(read);
  return items.every((item): item is T => item !== null) ? items : null;
}
