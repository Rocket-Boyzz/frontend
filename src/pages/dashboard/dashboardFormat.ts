import { formatPrice } from '../../components/shop/formatPrice';
import type { CompanyProduct, DashboardPeriod, Ratio, TrendUnit } from './dashboardTypes';

/*
 * SCR-023 숫자 표기(ROC-53). Figma 116:2005(주별)·124:2466(일별) 표기를 한곳에 모았다.
 * 비율은 0~1 소수(서버가 소수 셋째 자리로 반올림, 지표 정의 6절)로 받아 ×100 소수 첫째 자리 %로 보인다.
 * 화면에서 다시 반올림하지 않도록 천분율 정수로 바꿔 글자로 만든다(0.145 → 145 → "14.5").
 * 감소 부호는 Figma처럼 유니코드 빼기(−, U+2212)다.
 */
export const MINUS = '−';
const NUMBER = new Intl.NumberFormat('ko-KR');
/** 분모(고유 조회자)가 0이라 전환율이 없을 때(지표 정의 2.2). 0.0%와 구분한다. */
export const EMPTY_VALUE = '-';
/** EMPTY_VALUE의 뜻. 툴팁·화면 읽기 프로그램용 */
export const EMPTY_RATE_LABEL = '조회자 없음';

/** 상품 진열 상태 문구(BE-API §7 status) */
export const PRODUCT_STATUS_LABEL: Record<CompanyProduct['status'], string> = {
  listed: '진열 중',
  hidden: '진열 중단',
};

/**
 * 소수 셋째 자리 비율 → 천분율 정수. 0.145 * 1000이 144.99999…처럼 나오는 부동소수 표현만 정리하며,
 * 셋째 자리 아래 값을 새로 반올림하는 것이 아니다.
 */
function toPermille(rate: Ratio): number {
  return Math.round(rate * 1000);
}

/** 천분율 정수 → "14.5"(부호 없음) */
function permilleText(permille: number): string {
  const abs = Math.abs(permille);
  return `${Math.floor(abs / 10)}.${abs % 10}`;
}

/** 0.332 → "33.2%", null → "-" */
export function formatRate(rate: Ratio | null | undefined): string {
  if (rate === null || rate === undefined) return EMPTY_VALUE;
  return `${permilleText(toPermille(rate))}%`;
}

/** "95% 구간 27.2% ~ 39.7%"(윌슨 95% 구간) */
export function formatInterval({ lower, upper }: { lower: Ratio; upper: Ratio }): string {
  return `95% 구간 ${formatRate(lower)} ~ ${formatRate(upper)}`;
}

/** 모바일 "95% 27.2~39.7%"(Figma 123:2363) */
export function formatIntervalShort({ lower, upper }: { lower: Ratio; upper: Ratio }): string {
  return `95% ${permilleText(toPermille(lower))}~${permilleText(toPermille(upper))}%`;
}

function signed(value: number, text: string): string {
  if (value > 0) return `+${text}`;
  if (value < 0) return `${MINUS}${text}`;
  return `±${text}`;
}

/** 비율 변화량(%p). 둘 중 하나라도 없으면 null. */
export function formatPointDelta(
  current: Ratio | null | undefined,
  previous: Ratio | null | undefined,
): string | null {
  if (current === null || current === undefined || previous === null || previous === undefined) {
    return null;
  }
  const delta = toPermille(current) - toPermille(previous);
  return `${signed(delta, permilleText(delta))}%p`;
}

/** 사람 수 변화량 "+2명"·"−8명"·"±0명" */
export function formatCountDelta(current: number, previous: number): string {
  const delta = current - previous;
  return `${signed(delta, NUMBER.format(Math.abs(delta)))}명`;
}

/** 1.51 → "1.51배", 비교할 수 없으면(null) "-". 서버가 소수 둘째 자리로 준 값이라 자릿수만 맞춘다. */
export function formatRatioTimes(ratio: number | null): string {
  if (ratio === null) return EMPTY_VALUE;
  return `${formatRatioNumber(ratio)}배`;
}

/** 배수의 숫자 부분. 소수 둘째 자리 고정(1.509 → "1.51", 2 → "2.00"). 단위가 따로 적힌 자리에 쓴다. */
export function formatRatioNumber(ratio: number): string {
  return ratio.toFixed(2);
}

/** 0.083 → "+8.3%" */
export function formatSignedPercent(rate: Ratio): string {
  const permille = toPermille(rate);
  return signed(permille, `${permilleText(permille)}%`);
}

export function formatCount(count: number, unit = '명'): string {
  return `${NUMBER.format(count)}${unit}`;
}

/** "100g당 "(ml 카테고리는 "100ml당 "). 가격은 100g(ml)당 원이다. 단위가 응답에 없으면 붙이지 않는다. */
export function perUnitPrefix(amountUnit: 'g' | 'ml' | undefined): string {
  return amountUnit ? `100${amountUnit}당 ` : '';
}

/** 가격 범위 "760 ~ 1,010원"(25~75% 구간 등) */
export function formatPriceRange(low: number, high: number): string {
  return `${NUMBER.format(low)} ~ ${formatPrice(high)}`;
}

/** 모바일 가격 범위 "760~1,010"(Figma 123:2442) */
export function formatPriceRangeShort(low: number, high: number): string {
  return `${NUMBER.format(low)}~${NUMBER.format(high)}`;
}

export type DeltaTone = 'up' | 'down' | 'flat';

/** 변화량 글자 색 구분(Figma: 하락 status/err, 상승 status/ok). */
export function deltaTone(delta: string): DeltaTone {
  if (delta.startsWith('+')) return 'up';
  if (delta.startsWith(MINUS)) return 'down';
  return 'flat';
}

/** 카드 둘째 줄 비교 기준(Figma 주별 116:2005 · 일별 124:2466) */
export function compareLabel(unit: TrendUnit): string {
  return unit === 'week' ? '최근 주 vs 직전 주' : '마지막 날 vs 전날';
}

/** 모바일 카드 비교 기준(Figma 123:2363 "직전 주 대비") */
export function compareShortLabel(unit: TrendUnit): string {
  return unit === 'week' ? '직전 주 대비' : '전날 대비';
}

/** "2026-10-05 ~ 2026-10-25" */
export function formatPeriod({ from, to }: Pick<DashboardPeriod, 'from' | 'to'>): string {
  return `${from} ~ ${to}`;
}

/** 모바일 "10/05 ~ 10/25" */
export function formatPeriodShort({ from, to }: Pick<DashboardPeriod, 'from' | 'to'>): string {
  const short = (date: string) => `${date.slice(5, 7)}/${date.slice(8, 10)}`;
  return `${short(from)} ~ ${short(to)}`;
}

/** 모바일 추이 구간 "23.8~42.2%"(Figma 123:2451) */
export function formatIntervalRange({ lower, upper }: { lower: Ratio; upper: Ratio }): string {
  return `${permilleText(toPermille(lower))}~${permilleText(toPermille(upper))}%`;
}

/** 일별 축 이름 "10/5"(Figma 124:2492) */
export function formatDayLabel(date: string): string {
  return `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function utcDate(date: string): number {
  return Date.UTC(
    Number(date.slice(0, 4)),
    Number(date.slice(5, 7)) - 1,
    Number(date.slice(8, 10)),
  );
}

function toDateText(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

/** 주 시작일(월)부터 일요일까지 "10/05~10/11"(Figma 116:2116) */
export function formatWeekRange(weekStart: string): string {
  const end = toDateText(utcDate(weekStart) + 6 * DAY_MS);
  return formatPeriodShort({ from: weekStart, to: end }).replace(' ~ ', '~');
}

/** 진열 시각(UTC)이 속한 주(Asia/Seoul, 월요일 시작)를 1주차로 센 주차 */
export function weekNumber(weekStart: string, listedAt: string): number {
  const listedKst = new Date(Date.parse(listedAt) + 9 * 60 * 60 * 1000);
  const listedDay = Date.UTC(
    listedKst.getUTCFullYear(),
    listedKst.getUTCMonth(),
    listedKst.getUTCDate(),
  );
  // getUTCDay: 일 0 ~ 토 6 → 월요일까지 거슬러 간 날 수
  const sinceMonday = (listedKst.getUTCDay() + 6) % 7;
  const listedWeekStart = listedDay - sinceMonday * DAY_MS;
  return Math.floor((utcDate(weekStart) - listedWeekStart) / (7 * DAY_MS)) + 1;
}
