/*
 * SCR-023 차트 축·위치 계산(ROC-55). 차트 라이브러리 없이 Figma 좌표계(px)로 위치를 구하고,
 * 화면에서는 그 값을 그림 너비에 대한 비율로 바꿔 놓는다.
 * 축 규칙은 Figma 예시(주별 116:2080, 일별 124:2492, 고객군 117:2078)의 눈금이 나오도록 정했다.
 */

export interface Axis {
  /** 축 끝 값 */
  max: number;
  /** 눈금 값(0부터) */
  ticks: number[];
}

/** 부동소수 오차 정리(0.30000000000000004 → 0.3) */
function tidy(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function ticksOf(max: number, step: number): number[] {
  const count = Math.round(max / step);
  return Array.from({ length: count + 1 }, (_, index) => tidy(index * step));
}

/**
 * 조회자·구매자 막대 축. 가장 큰 값을 눈금 간격으로 반올림한 값이 축 끝이다(주별 96→100, 일별 23→20).
 * 반올림이라 가장 큰 막대가 축 끝보다 조금 높을 수 있다(Figma 일별처럼 위쪽 여백에 들어간다).
 */
export function barCountAxis(maxCount: number, step: number): Axis {
  const max = Math.max(1, Math.round(maxCount / step)) * step;
  return { max, ticks: ticksOf(max, step) };
}

/**
 * 추이 전환율 축. 눈금 4칸, 간격은 10%p 단위로 가장 높은 점이 들어가게 고른다(32.3%→0~40%, 52.9%→0~80%).
 * 95% 구간은 축 밖으로 조금 나갈 수 있다(Figma 1주차 위끝 42.2%).
 */
export function trendRateAxis(maxRate: number): Axis {
  const stepPercent = Math.max(10, Math.ceil((maxRate * 100) / 4 / 10 - 1e-9) * 10);
  const step = stepPercent / 100;
  return { max: tidy(step * 4), ticks: ticksOf(step * 4, step) };
}

/** 고객군 전환율 축. 20%p 간격, 95% 구간 위끝이 들어가게(50.9%→0~60%), 최소 0~40%. */
export function forestAxis(maxUpper: number): Axis {
  const max = Math.max(0.4, tidy(Math.ceil(maxUpper / 0.2 - 1e-9) * 0.2));
  return { max, ticks: ticksOf(max, 0.2) };
}

/** 모바일 전환율 막대 범위. 95% 구간 위끝을 5%p 단위로 올린다(42.2%→0~45%). */
export function mobileRateRange(maxUpper: number): number {
  return tidy(Math.max(5, Math.ceil((maxUpper * 100) / 5 - 1e-9) * 5) / 100);
}

/** 0~domainMax 값을 from~to 좌표로 옮긴다. 세로축이면 from이 아래(0)다. */
export function scaleLinear(value: number, domainMax: number, from: number, to: number): number {
  if (domainMax <= 0) return from;
  return from + (value / domainMax) * (to - from);
}

/** left~right를 count칸으로 나눈 index번째 칸의 가운데 x */
export function columnCenter(index: number, count: number, left: number, right: number): number {
  return left + ((right - left) / count) * (index + 0.5);
}

/** Figma px 좌표를 그림 너비에 대한 % 문자열로 */
export function percentOf(value: number, total: number): string {
  return `${tidy((value / total) * 100)}%`;
}
