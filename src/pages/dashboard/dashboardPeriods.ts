import type { CompanyProduct, DashboardPeriod } from './dashboardTypes';

/*
 * 기간 선택지(지표 정의 3.1·3.2). 고를 수 있는 날짜는 상품의 운영 기간(진열일 ~ 오늘 또는 내린 날) 안이고,
 * 기본값은 운영 기간 전체다. 날짜는 Asia/Seoul 기준 YYYY-MM-DD.
 */

export const DEFAULT_PERIOD_ID = 'all';

const DAY_MS = 24 * 60 * 60 * 1000;
const SEOUL_OFFSET_MS = 9 * 60 * 60 * 1000;

/**
 * 오늘의 Asia/Seoul 날짜. 운영 기간 끝(진열 중 상품)에 쓴다.
 * @param now 현재 시각. 테스트가 날짜를 고정할 수 있게 바꿔 끼운다(기본은 시스템 시각, vi.setSystemTime으로도 고정된다)
 */
export function todaySeoul(now: () => Date = () => new Date()): string {
  return toSeoulDate(now().toISOString());
}

/** ISO 시각(UTC)의 Asia/Seoul 날짜 */
export function toSeoulDate(iso: string): string {
  return new Date(Date.parse(iso) + SEOUL_OFFSET_MS).toISOString().slice(0, 10);
}

function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/**
 * 진열일부터 그 날까지 수집한 날 수. 진열한 날(Asia/Seoul)이 1일째다(Figma 122:2433 "수집 6일째").
 * @param listedAt 진열 시각(ISO, UTC) — 응답 collection.listedAt
 * @param date 센 마지막 날(Asia/Seoul YYYY-MM-DD) — 응답 range.to
 */
export function collectionDays(listedAt: string, date: string): number {
  const start = Date.parse(`${toSeoulDate(listedAt)}T00:00:00Z`);
  return Math.round((Date.parse(`${date}T00:00:00Z`) - start) / DAY_MS) + 1;
}

/**
 * 고른 기간이 진열일(Asia/Seoul)보다 뒤에 시작하는지, 곧 운영 기간 일부만 골랐는지.
 * 판정 보류 카드의 일수 줄(ROC-57)과 반응 없음 안내(ROC-181)가 같은 기준을 쓴다(ADR-039 제안: 고른 기간 기준).
 * @param listedAt 진열 시각(ISO, UTC) — 응답 collection.listedAt
 * @param range 고른 기간(Asia/Seoul YYYY-MM-DD) — 응답 range
 */
export function isPartialPeriod(listedAt: string, range: { from: string; to: string }): boolean {
  return range.from > toSeoulDate(listedAt);
}

/**
 * 판정 보류 카드 둘째 줄(ROC-57, 2026-11-03 사용자 결정).
 * 고른 기간이 진열일부터(또는 그보다 이르게) 시작하면 "수집 N일째"(진열일 ~ range.to, Figma 122:2433),
 * 진열일 이후에 시작하면(운영 기간 일부만 고른 경우) "고른 기간 N일"(range.from ~ range.to, Asia/Seoul, 양 끝 포함)이다.
 */
export function formatCollectionSpan(
  listedAt: string,
  range: { from: string; to: string },
): string {
  if (!isPartialPeriod(listedAt, range)) return `수집 ${collectionDays(listedAt, range.to)}일째`;
  const days =
    Math.round(
      (Date.parse(`${range.to}T00:00:00Z`) - Date.parse(`${range.from}T00:00:00Z`)) / DAY_MS,
    ) + 1;
  return `고른 기간 ${days}일`;
}

/** 최근 n일 선택지. 운영 기간 전체와 같거나 넘으면 두지 않는다. */
const RECENT: readonly { id: string; days: number }[] = [
  { id: 'last-2-weeks', days: 14 },
  { id: 'last-week', days: 7 },
];

/**
 * 운영 기간 전체 + 운영 기간 안에 들어가는 최근 2주·최근 1주.
 * @param listedAt 진열 시각(ISO, UTC)
 * @param endDate 운영 기간 끝 날짜(오늘 또는 진열을 내린 날, Asia/Seoul)
 */
export function periodOptions(listedAt: string, endDate: string): DashboardPeriod[] {
  const start = toSeoulDate(listedAt);
  const all: DashboardPeriod = { id: DEFAULT_PERIOD_ID, from: start, to: endDate };
  const recent = RECENT.map(({ id, days }) => ({
    id,
    from: addDays(endDate, -(days - 1)),
    to: endDate,
  })).filter((period) => period.from > start);
  return [all, ...recent];
}

/**
 * 상품의 운영 기간 끝 날짜(Asia/Seoul). 내린 상품은 내린 날(hiddenAt의 날짜), 진열 중이면 오늘이다(지표 정의 3.1).
 * 서버(KstDateRange.operatingPeriod)와 같은 규칙이다: hiddenAt 값만 보고(상태는 보지 않는다) min(내린 날, 오늘)로 자르고,
 * 끝이 진열일보다 앞서면(시계 차이) 진열일 하루로 본다. 내렸는데 hiddenAt이 null이면 서버처럼 오늘이다.
 * @param today 오늘(Asia/Seoul YYYY-MM-DD) — todaySeoul()
 */
export function operatingEndDate(
  product: Pick<CompanyProduct, 'listedAt' | 'hiddenAt'>,
  today: string,
): string {
  const hiddenDate = product.hiddenAt ? toSeoulDate(product.hiddenAt) : null;
  // 내린 날이 오늘보다 앞일 때만 그 날로 자른다(오늘보다 뒤면 오늘, 서버의 min(내린 날, 오늘)).
  const end = hiddenDate !== null && hiddenDate < today ? hiddenDate : today;
  const start = toSeoulDate(product.listedAt);
  return end < start ? start : end;
}

/** 상품의 기간 선택지: 진열일 ~ 오늘(내린 상품은 내린 날) 안의 전체·최근 2주·최근 1주. */
export function productPeriodOptions(
  product: Pick<CompanyProduct, 'listedAt' | 'hiddenAt'>,
  today: string,
): DashboardPeriod[] {
  return periodOptions(product.listedAt, operatingEndDate(product, today));
}
