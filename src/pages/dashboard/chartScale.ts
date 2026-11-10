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

/** value 이상인 가장 작은 1·2·5×10ⁿ */
function niceStep(value: number): number {
  const power = 10 ** Math.floor(Math.log10(value));
  const nice = [1, 2, 5, 10].find((factor) => factor * power >= value - 1e-9) ?? 10;
  return nice * power;
}

/**
 * 조회자·구매자 막대 축(사람 수).
 * - 눈금 간격: 최댓값의 1/3 이상인 가장 작은 1·2·5×10ⁿ(최소 1명) → 눈금 2~4개
 * - 축 끝: 최댓값을 간격으로 반올림. 가장 큰 막대가 축 끝을 넘어 위 여유(headroomPx)까지 넘치면 올림.
 * Figma 결과와 같다: 주별 96명 → 0·50·100, 일별 23명 → 0·10·20(3명 넘침 14px < 여유 54px).
 * 올림만 쓰면 일별 23명이 0~30이 되어 Figma 124:2492(0~20)와 달라진다.
 * @param heightPx 0부터 축 끝까지 막대 높이(px)
 * @param headroomPx 축 끝 위로 막대가 넘쳐도 되는 높이(px)
 */
export function barCountAxis(maxCount: number, heightPx: number, headroomPx: number): Axis {
  const value = Math.max(0, maxCount);
  const step = Math.max(1, niceStep(Math.max(value, 1) / 3));
  let max = Math.max(1, Math.round(value / step)) * step;
  if (((value - max) / max) * heightPx > headroomPx) max = Math.ceil(value / step) * step;
  return { max, ticks: ticksOf(max, step) };
}

/** 추이 전환율 눈금 간격 후보(%p). 4칸이라 축 끝은 40·80·100% */
const RATE_STEPS = [10, 20, 25];

/**
 * 추이 전환율 축. 눈금 4칸, 간격은 10·20·25%p 중 가장 높은 점이 들어가는 가장 작은 값(32.3%→0~40%, 52.9%→0~80%,
 * 85%·100%→0~100%). 축 끝은 100%를 넘지 않는다. 95% 구간은 축 밖으로 조금 나갈 수 있다(Figma 1주차 위끝 42.2%).
 */
export function trendRateAxis(maxRate: number): Axis {
  const percent = maxRate * 100;
  const stepPercent =
    RATE_STEPS.find((step) => step * 4 >= percent - 1e-9) ?? RATE_STEPS[RATE_STEPS.length - 1];
  const step = stepPercent / 100;
  return { max: tidy(step * 4), ticks: ticksOf(step * 4, step) };
}

/**
 * 상품 간 비교 막대 축 끝(전환율, ROC-59). Figma 117:2049·123:2494는 이 상품 33.2%가 트랙의 83%(0~40%)가 되게 그렸다.
 * 100% 이하는 추이 축(trendRateAxis)과 같은 규칙이고, 평균이 100%를 넘으면(구매자가 조회자보다 많은 경우) 0.5(50%p) 단위로 올린다.
 * 막대 길이를 0~1로 고정하지 않는다.
 */
export function comparisonRateMax(maxRate: number): number {
  if (maxRate <= 1) return trendRateAxis(maxRate).max;
  return tidy(Math.ceil(maxRate * 2 - 1e-9) / 2);
}

/** x축 글자를 몇 칸마다 보일지. 칸 너비(Figma px)가 minSpacing보다 좁으면 건너뛴다(겹치지 않게). */
export function labelEvery(count: number, left: number, right: number, minSpacing: number): number {
  if (count <= 0) return 1;
  return Math.max(1, Math.ceil(minSpacing / ((right - left) / count) - 1e-9));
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
