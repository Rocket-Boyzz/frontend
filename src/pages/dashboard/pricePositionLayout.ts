import { percentOf } from './chartScale';

/*
 * SCR-023 테스트 가격의 카테고리 안 위치(ROC-200, Figma 117:2189)의 좌표 계산.
 * 그림 너비 526px 안에서 25~75% 띠는 왼쪽 60px에서 408px 폭이다(Figma 117:2193). 값은 모두 100g(ml)당 원이다.
 * 위치는 서버 값(p25·p75·중앙값·unitPrice)만으로 정하고 테스트 가격을 직접 환산하지 않는다.
 */

export const PLOT_WIDTH = 526;
export const RANGE_LEFT = 60;
export const RANGE_WIDTH = 408;
/** 테스트 가격 점 지름(Figma 117:2195) */
const DOT_SIZE = 14;

/** 점이 그림 밖으로 나가지 않는 띠 기준 위치(0 = 25% 값, 1 = 75% 값). 띠 밖 값도 이 안에서 그린다. */
const DOT_MIN = (DOT_SIZE / 2 - RANGE_LEFT) / RANGE_WIDTH;
const DOT_MAX = (PLOT_WIDTH - DOT_SIZE / 2 - RANGE_LEFT) / RANGE_WIDTH;

/** 값이 25~75% 띠 안·아래·위 어디인지 */
export type PricePlace = 'below' | 'within' | 'above';

export function placeOf(value: number, p25: number, p75: number): PricePlace {
  if (value < p25) return 'below';
  if (value > p75) return 'above';
  return 'within';
}

/**
 * 값의 띠 기준 위치(0 = 25% 값, 1 = 75% 값). 띠 밖이면 0 미만·1 초과다.
 * 25%와 75% 값이 같아 띠 폭이 0이면 같은 값은 가운데, 다른 값은 띠 밖으로 둔다.
 */
export function rangeFraction(value: number, p25: number, p75: number): number {
  if (p75 <= p25) {
    if (value < p25) return -1;
    if (value > p75) return 2;
    return 0.5;
  }
  return (value - p25) / (p75 - p25);
}

/** 테스트 가격 점의 띠 기준 위치. 그림 밖으로 나가지 않게 자른다. */
export function dotFraction(fraction: number): number {
  return Math.min(DOT_MAX, Math.max(DOT_MIN, fraction));
}

/** 띠 기준 위치 → 그림 너비에 대한 left(%) */
export function plotLeft(fraction: number): string {
  return percentOf(RANGE_LEFT + fraction * RANGE_WIDTH, PLOT_WIDTH);
}

/** 띠 기준 위치 → 그림 너비에 대한 위치(0~1). 좁은 화면에서 글자가 그림 밖으로 나가지 않게 밀어 맞추는 데 쓴다. */
export function plotFraction(fraction: number): number {
  return Math.min(1, Math.max(0, (RANGE_LEFT + fraction * RANGE_WIDTH) / PLOT_WIDTH));
}

export const RANGE_LEFT_PERCENT = percentOf(RANGE_LEFT, PLOT_WIDTH);
export const RANGE_WIDTH_PERCENT = percentOf(RANGE_WIDTH, PLOT_WIDTH);

export type LabelAnchor = 'start' | 'center' | 'end';

/**
 * 글자를 점·세로선 가운데에 두면 그림 밖으로 나갈 만큼 가장자리면 가장자리 쪽 끝에 맞춘다.
 * 위치는 띠 기준(0~1)이고, edge 안쪽(edge ~ 1-edge)이면 가운데다.
 */
export function anchorOf(fraction: number, edge: number): LabelAnchor {
  if (fraction < edge) return 'start';
  if (fraction > 1 - edge) return 'end';
  return 'center';
}
