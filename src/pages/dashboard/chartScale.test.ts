import { describe, expect, it } from 'vitest';
import {
  barCountAxis,
  columnCenter,
  forestAxis,
  mobileRateRange,
  scaleLinear,
  trendRateAxis,
} from './chartScale';

describe('ROC-55 차트 축·위치 계산(Figma 116:2080·124:2492·117:2078 좌표로 확인)', () => {
  it('조회자 막대 축: 주별 최대 96명이면 0~100(50 간격), 일별 최대 23명이면 0~20(10 간격)', () => {
    expect(barCountAxis(96, 50)).toEqual({ max: 100, ticks: [0, 50, 100] });
    expect(barCountAxis(23, 10)).toEqual({ max: 20, ticks: [0, 10, 20] });
    expect(barCountAxis(0, 10)).toEqual({ max: 10, ticks: [0, 10] });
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

  it('전환율 점: 주별 0% y=330, 40% y=210이면 32.3%는 y=233.1', () => {
    expect(scaleLinear(0.323, 0.4, 330, 210)).toBeCloseTo(233.1);
  });

  it('열 가운데: 주별 3열(x 60~1030)은 221.67·545·868.33, 일별 21열(x 60~1080) 첫 열은 84.29', () => {
    expect(columnCenter(0, 3, 60, 1030)).toBeCloseTo(221.67, 1);
    expect(columnCenter(1, 3, 60, 1030)).toBeCloseTo(545);
    expect(columnCenter(0, 21, 60, 1080)).toBeCloseTo(84.29, 1);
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
