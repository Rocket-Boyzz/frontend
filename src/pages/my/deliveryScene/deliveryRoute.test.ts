import { describe, expect, it } from 'vitest';
import { DELIVERY_STAGE_AFTER_MS } from '../deliveryStatus';
import {
  arrivalEtaSecondsAt,
  pointOnRoute,
  ROUTE_LENGTH,
  ROUTE_PATH,
  routeProgressAt,
} from './deliveryRoute';

const SECOND = 1000;
const SHIPPING = DELIVERY_STAGE_AFTER_MS.shipping;
const ARRIVED = DELIVERY_STAGE_AFTER_MS.arrived;

describe('ROC-293 배송 중 가상 지도 경로(프로토타입 조합안 ROUTE)', () => {
  it('경로는 가게(28,170)에서 출발해 모서리를 둥글게 돌아 집(304,50)에 닿는다', () => {
    expect(ROUTE_PATH).toBe(
      'M28 170 L138 170 Q150 170 150 158 L150 122 Q150 110 162 110 L238 110 Q250 110 250 98 L250 62 Q250 50 262 50 L304 50',
    );
    expect(pointOnRoute(0)).toEqual({ x: 28, y: 170 });
    expect(pointOnRoute(1)).toEqual({ x: 304, y: 50 });
  });

  it('위치는 경로 길이 비율이다(첫 직선 110을 지나면 첫 모서리 시작점)', () => {
    // 직선 합 300 + 모서리 곡선 4개. 모서리(끝점 12 떨어진 2차 베지어) 하나의 길이는 적분값 약 19.478이다.
    expect(ROUTE_LENGTH).toBeCloseTo(300 + 4 * 19.478, 1);
    const corner = pointOnRoute(110 / ROUTE_LENGTH);
    expect(corner.x).toBeCloseTo(138, 5);
    expect(corner.y).toBeCloseTo(170, 5);
  });

  it('범위 밖 값은 양 끝으로 자른다', () => {
    expect(pointOnRoute(-1)).toEqual(pointOnRoute(0));
    expect(pointOnRoute(2)).toEqual(pointOnRoute(1));
  });
});

describe('ROC-293 트럭 위치와 남은 시간은 주문 후 경과 시간으로 계산한다', () => {
  it('배송 중 단계(10.5~14초) 동안 경로의 10%에서 95%까지 일정하게 움직인다', () => {
    expect(routeProgressAt(SHIPPING)).toBeCloseTo(0.1, 10);
    expect(routeProgressAt((SHIPPING + ARRIVED) / 2)).toBeCloseTo(0.525, 10);
    expect(routeProgressAt(ARRIVED)).toBeCloseTo(0.95, 10);
  });

  it('배송 중 단계 앞뒤는 시작·끝 위치에 머문다', () => {
    expect(routeProgressAt(0)).toBeCloseTo(0.1, 10);
    expect(routeProgressAt(ARRIVED + 60 * SECOND)).toBeCloseTo(0.95, 10);
    expect(routeProgressAt(Number.NaN)).toBeCloseTo(0.1, 10);
  });

  it('남은 시간은 도착(14초)까지 남은 초를 올림하고, 1초 아래로 내려가지 않는다', () => {
    // 배송 중이 시작될 때 3.5초 남아 "약 4초"에서 시작한다.
    expect(arrivalEtaSecondsAt(SHIPPING)).toBe(4);
    expect(arrivalEtaSecondsAt(SHIPPING + 500)).toBe(3);
    expect(arrivalEtaSecondsAt(SHIPPING + 500 + 1)).toBe(3);
    expect(arrivalEtaSecondsAt(SHIPPING + 1500)).toBe(2);
    expect(arrivalEtaSecondsAt(ARRIVED - 200)).toBe(1);
    expect(arrivalEtaSecondsAt(ARRIVED + SECOND)).toBe(1);
    expect(arrivalEtaSecondsAt(Number.NaN)).toBe(4);
  });
});
