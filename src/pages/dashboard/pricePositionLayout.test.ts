import { describe, expect, it } from 'vitest';
import {
  anchorOf,
  dotFraction,
  placeOf,
  plotFraction,
  plotLeft,
  RANGE_LEFT_PERCENT,
  RANGE_WIDTH_PERCENT,
  rangeFraction,
} from './pricePositionLayout';

/*
 * ROC-200 테스트 가격 위치 좌표. 기준 값은 Figma 117:2189(25% 760 · 중앙값 870 · 75% 1,010 · 테스트 942, 그림 너비 526).
 * TC 시나리오 없음: ROC-200 — 25~75% 띠 위 테스트 가격·중앙값 위치와 띠 밖 처리
 */

/** 퍼센트 문자열 → 526px 그림 기준 px */
function pxOf(percent: string): number {
  return (Number.parseFloat(percent) / 100) * 526;
}

describe('ROC-200 rangeFraction·plotLeft', () => {
  it('띠는 왼쪽 60px에서 408px 폭이다(Figma 117:2193)', () => {
    expect(pxOf(RANGE_LEFT_PERCENT)).toBeCloseTo(60, 1);
    expect(pxOf(RANGE_WIDTH_PERCENT)).toBeCloseTo(408, 1);
  });

  it('중앙값 870은 세로선 왼쪽 끝 239.52px(Figma 239), 테스트 942는 점 가운데 357.02px(Figma 350 + 7)에 놓인다', () => {
    expect(pxOf(plotLeft(rangeFraction(870, 760, 1010)))).toBeCloseTo(239.52, 1);
    expect(pxOf(plotLeft(rangeFraction(942, 760, 1010)))).toBeCloseTo(357.02, 1);
  });

  it('25% 값은 0, 75% 값은 1이다', () => {
    expect(rangeFraction(3900, 3900, 5200)).toBe(0);
    expect(rangeFraction(5200, 3900, 5200)).toBe(1);
  });

  it('띠 밖 값은 0 미만·1 초과다', () => {
    expect(rangeFraction(3000, 3900, 5200)).toBeLessThan(0);
    expect(rangeFraction(8000, 3900, 5200)).toBeGreaterThan(1);
  });

  it('25%와 75% 값이 같으면 같은 값은 가운데, 다른 값은 띠 밖이다', () => {
    expect(rangeFraction(4000, 4000, 4000)).toBe(0.5);
    expect(rangeFraction(3000, 4000, 4000)).toBeLessThan(0);
    expect(rangeFraction(5000, 4000, 4000)).toBeGreaterThan(1);
  });
});

describe('ROC-200 dotFraction', () => {
  it('띠 안 위치는 그대로 둔다', () => {
    expect(dotFraction(0.5)).toBe(0.5);
  });

  it('띠 밖으로 크게 벗어나도 점이 그림(0~526px) 안에 머문다', () => {
    const left = pxOf(plotLeft(dotFraction(-50)));
    const right = pxOf(plotLeft(dotFraction(50)));
    expect(left).toBeCloseTo(7, 1);
    expect(right).toBeCloseTo(519, 1);
  });
});

describe('ROC-200 placeOf', () => {
  it('25% 값 미만은 below, 75% 값 초과는 above, 같거나 안은 within이다', () => {
    expect(placeOf(3899, 3900, 5200)).toBe('below');
    expect(placeOf(3900, 3900, 5200)).toBe('within');
    expect(placeOf(5200, 3900, 5200)).toBe('within');
    expect(placeOf(5201, 3900, 5200)).toBe('above');
  });
});

describe('ROC-200 anchorOf', () => {
  it('가장자리에서는 그 쪽 끝에, 가운데에서는 가운데에 맞춘다', () => {
    expect(anchorOf(0.05, 0.2)).toBe('start');
    expect(anchorOf(0.5, 0.2)).toBe('center');
    expect(anchorOf(0.95, 0.2)).toBe('end');
  });
});

describe('ROC-274 plotFraction', () => {
  it('띠 기준 위치를 그림 너비에 대한 0~1 위치로 바꾸고 그림 밖 값은 가장자리로 자른다', () => {
    // 띠 왼쪽 끝 60px, 오른쪽 끝 468px (그림 526)
    expect(plotFraction(0)).toBeCloseTo(60 / 526, 5);
    expect(plotFraction(1)).toBeCloseTo(468 / 526, 5);
    expect(plotFraction(0.5)).toBeCloseTo(264 / 526, 5);
    expect(plotFraction(-10)).toBe(0);
    expect(plotFraction(10)).toBe(1);
  });
});
