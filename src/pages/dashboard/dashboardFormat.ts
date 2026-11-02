import { formatPrice } from '../../components/shop/formatPrice';
import type { DashboardPeriod, Ratio, TrendUnit } from './dashboardTypes';

/*
 * SCR-023 숫자 표기(ROC-53). Figma 116:2005(주별)·124:2466(일별) 표기를 한곳에 모았다.
 * 비율은 0~1 소수로 받아 소수 한 자리 %로 보인다. 감소 부호는 Figma처럼 유니코드 빼기(−, U+2212)다.
 */
const MINUS = '−';
const NUMBER = new Intl.NumberFormat('ko-KR');
/** 고유 조회자 0명 등으로 값이 없을 때. 표시 방식은 ROC-157에서 정한다. */
export const EMPTY_VALUE = '—';

function oneDecimal(value: number): string {
  return (Math.round(value * 10) / 10).toFixed(1);
}

/** 0.332 → "33.2%", null → "—" */
export function formatRate(rate: Ratio | null | undefined): string {
  if (rate === null || rate === undefined) return EMPTY_VALUE;
  return `${oneDecimal(rate * 100)}%`;
}

/** "95% 구간 27.2% ~ 39.7%"(윌슨 95% 구간) */
export function formatInterval({ lower, upper }: { lower: Ratio; upper: Ratio }): string {
  return `95% 구간 ${formatRate(lower)} ~ ${formatRate(upper)}`;
}

/** 모바일 "95% 27.2~39.7%"(Figma 123:2363) */
export function formatIntervalShort({ lower, upper }: { lower: Ratio; upper: Ratio }): string {
  return `95% ${oneDecimal(lower * 100)}~${oneDecimal(upper * 100)}%`;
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
  const delta = Math.round((current - previous) * 1000) / 10;
  return `${signed(delta, oneDecimal(Math.abs(delta)))}%p`;
}

/** 사람 수 변화량 "+2명"·"−8명"·"±0명" */
export function formatCountDelta(current: number, previous: number): string {
  const delta = current - previous;
  return `${signed(delta, NUMBER.format(Math.abs(delta)))}명`;
}

/** 1.509 → "1.51배" */
export function formatRatioTimes(ratio: number): string {
  return `${ratio.toFixed(2)}배`;
}

/** 0.094 → "+9.4%" */
export function formatSignedPercent(rate: Ratio): string {
  const value = Math.round(rate * 1000) / 10;
  return signed(value, `${oneDecimal(Math.abs(value))}%`);
}

export function formatCount(count: number, unit = '명'): string {
  return `${NUMBER.format(count)}${unit}`;
}

/** 참고 가격 범위 "3,900 ~ 5,200원" */
export function formatPriceRange(low: number, high: number): string {
  return `${NUMBER.format(low)} ~ ${formatPrice(high)}`;
}

/** 모바일 참고 가격 범위 "3,900~5,200"(Figma 123:2363) */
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
