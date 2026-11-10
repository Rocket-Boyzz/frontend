import { describe, expect, it } from 'vitest';
import {
  barCountAxis,
  columnCenter,
  comparisonRateMax,
  forestAxis,
  labelEvery,
  mobileRateRange,
  scaleLinear,
  trendRateAxis,
} from './chartScale';

describe('ROC-55 차트 축·위치 계산(Figma 116:2080·124:2492·117:2078 좌표로 확인)', () => {
  // 주별: 막대 높이 130px, 축 끝 위 여유 12px(30 − 숫자 글자 18). 일별: 막대 높이 96px, 여유 54px.
  const WEEK = { height: 130, headroom: 12 };
  const DAY = { height: 96, headroom: 54 };

  it('조회자 막대 축: Figma처럼 주별 96명이면 0~100, 일별 23명이면 0~20(위 여유 안이라 넘쳐도 됨)', () => {
    expect(barCountAxis(96, WEEK.height, WEEK.headroom)).toEqual({ max: 100, ticks: [0, 50, 100] });
    expect(barCountAxis(23, DAY.height, DAY.headroom)).toEqual({ max: 20, ticks: [0, 10, 20] });
    expect(barCountAxis(0, DAY.height, DAY.headroom)).toEqual({ max: 1, ticks: [0, 1] });
  });

  it('조회자 막대 축 경계값: 여유를 넘으면 올리고, 눈금은 1·2·5×10ⁿ 간격으로 2~5개', () => {
    expect(barCountAxis(74, WEEK.height, WEEK.headroom)).toEqual({ max: 100, ticks: [0, 50, 100] });
    expect(barCountAxis(1000, WEEK.height, WEEK.headroom)).toEqual({
      max: 1000,
      ticks: [0, 500, 1000],
    });
    expect(barCountAxis(200, DAY.height, DAY.headroom)).toEqual({ max: 200, ticks: [0, 100, 200] });
    for (const value of [1, 7, 31, 74, 149, 151, 999, 1234, 98765]) {
      for (const layout of [WEEK, DAY]) {
        const axis = barCountAxis(value, layout.height, layout.headroom);
        expect(axis.ticks.length).toBeGreaterThanOrEqual(2);
        expect(axis.ticks.length).toBeLessThanOrEqual(5);
        // 가장 큰 막대가 위 여유를 넘지 않는다
        expect(((value - axis.max) / axis.max) * layout.height).toBeLessThanOrEqual(
          layout.headroom,
        );
      }
    }
  });

  it('막대 높이: 주별 0명 y=160, 100명 y=30이면 96명 막대 위 y=35.2', () => {
    expect(scaleLinear(96, 100, 160, 30)).toBeCloseTo(35.2);
    expect(scaleLinear(31, 100, 160, 30)).toBeCloseTo(119.7);
  });

  it('전환율 축: 가장 높은 점이 32.3%면 0~40%(10 간격), 52.9%면 0~80%(20 간격)', () => {
    expect(trendRateAxis(0.323)).toEqual({ max: 0.4, ticks: [0, 0.1, 0.2, 0.3, 0.4] });
    expect(trendRateAxis(0.529)).toEqual({ max: 0.8, ticks: [0, 0.2, 0.4, 0.6, 0.8] });
    expect(trendRateAxis(0)).toEqual({ max: 0.4, ticks: [0, 0.1, 0.2, 0.3, 0.4] });
  });

  it('전환율 축 끝은 100%를 넘지 않는다(85%·100%면 0~100%, 25 간격)', () => {
    const full = { max: 1, ticks: [0, 0.25, 0.5, 0.75, 1] };
    expect(trendRateAxis(0.85)).toEqual(full);
    expect(trendRateAxis(1)).toEqual(full);
  });

  it('전환율 점: 주별 0% y=330, 40% y=210이면 32.3%는 y=233.1', () => {
    expect(scaleLinear(0.323, 0.4, 330, 210)).toBeCloseTo(233.1);
  });

  it('열 가운데: 주별 3열(x 60~1030)은 221.67·545·868.33, 일별 21열(x 60~1080) 첫 열은 84.29', () => {
    expect(columnCenter(0, 3, 60, 1030)).toBeCloseTo(221.67, 1);
    expect(columnCenter(1, 3, 60, 1030)).toBeCloseTo(545);
    expect(columnCenter(0, 21, 60, 1080)).toBeCloseTo(84.29, 1);
  });

  it('x축 글자는 칸이 좁으면 건너뛴다: 일별 21일은 모두, 45일은 하나 걸러, 주별 3주는 모두', () => {
    expect(labelEvery(21, 60, 1080, 40)).toBe(1);
    expect(labelEvery(45, 60, 1080, 40)).toBe(2);
    expect(labelEvery(120, 60, 1080, 40)).toBe(5);
    expect(labelEvery(3, 60, 1030, 76)).toBe(1);
  });

  it('고객군 축: 95% 구간 위끝 최대 50.9%면 0~60%(20 간격), x 80~418에서 27.8%는 x=236.6', () => {
    expect(forestAxis(0.509)).toEqual({ max: 0.6, ticks: [0, 0.2, 0.4, 0.6] });
    expect(forestAxis(0.1)).toEqual({ max: 0.4, ticks: [0, 0.2, 0.4] });
    expect(scaleLinear(0.278, 0.6, 80, 418)).toBeCloseTo(236.6, 1);
  });

  it('모바일 막대 범위: 구간 위끝 최대 42.2%면 0~45%', () => {
    expect(mobileRateRange(0.422)).toBeCloseTo(0.45);
    expect(mobileRateRange(0)).toBeCloseTo(0.05);
  });
});

describe('ROC-59 상품 간 비교 막대 축(Figma 117:2049·123:2494)', () => {
  it('이 상품 33.2%면 0~40%라 막대가 트랙의 83%다(Figma 143.5/173, 273.7/330)', () => {
    const max = comparisonRateMax(0.332);
    expect(max).toBeCloseTo(0.4);
    expect(scaleLinear(0.332, max, 0, 173)).toBeCloseTo(143.5, 0);
    expect(scaleLinear(0.239, max, 0, 173)).toBeCloseTo(103.3, 0);
    expect(scaleLinear(0.22, max, 0, 173)).toBeCloseTo(95.3, 0);
  });

  it('값이 없거나 0이어도 축이 있고, 100% 이하는 추이 축 규칙(40·80·100%)을 따른다', () => {
    expect(comparisonRateMax(0)).toBeCloseTo(0.4);
    expect(comparisonRateMax(0.529)).toBeCloseTo(0.8);
    expect(comparisonRateMax(1)).toBeCloseTo(1);
  });

  it('100%를 넘으면 0.5 단위로 올려 막대가 트랙을 넘지 않게 한다', () => {
    expect(comparisonRateMax(1.01)).toBeCloseTo(1.5);
    expect(comparisonRateMax(1.5)).toBeCloseTo(1.5);
    expect(comparisonRateMax(2)).toBeCloseTo(2);
    expect(comparisonRateMax(10)).toBeCloseTo(10);
  });
});
