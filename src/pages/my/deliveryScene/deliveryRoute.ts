import { DELIVERY_STAGE_AFTER_MS } from '../deliveryStatus';

/*
 * 배송 중 가상 지도(ROC-293)의 트럭 경로와 남은 시간. 값은 확정 프로토타입 조합안(ROUTE, drawMap)과 같다.
 * 지도는 viewBox 360×220 좌표이고, 경로는 가게(28,170)에서 집(304,50)까지 직선과 둥근 모서리(2차 베지어)로 이어진다.
 * 브라우저 경로 API(getPointAtLength)는 jsdom에 없어서, 같은 경로를 짧은 선분으로 나눠 길이 비율로 위치를 계산한다.
 * 지나온 길(실선)은 pathLength=1로 그리므로 같은 비율(progress)을 그대로 쓴다.
 */

export interface RoutePoint {
  x: number;
  y: number;
}

type RouteSegment =
  { kind: 'line'; to: RoutePoint } | { kind: 'curve'; control: RoutePoint; to: RoutePoint };

const ROUTE_START: RoutePoint = { x: 28, y: 170 };

const ROUTE_SEGMENTS: readonly RouteSegment[] = [
  { kind: 'line', to: { x: 138, y: 170 } },
  { kind: 'curve', control: { x: 150, y: 170 }, to: { x: 150, y: 158 } },
  { kind: 'line', to: { x: 150, y: 122 } },
  { kind: 'curve', control: { x: 150, y: 110 }, to: { x: 162, y: 110 } },
  { kind: 'line', to: { x: 238, y: 110 } },
  { kind: 'curve', control: { x: 250, y: 110 }, to: { x: 250, y: 98 } },
  { kind: 'line', to: { x: 250, y: 62 } },
  { kind: 'curve', control: { x: 250, y: 50 }, to: { x: 262, y: 50 } },
  { kind: 'line', to: { x: 304, y: 50 } },
];

/** 지도에 그리는 경로(점선·지나온 길 공통). */
export const ROUTE_PATH = [
  `M${ROUTE_START.x} ${ROUTE_START.y}`,
  ...ROUTE_SEGMENTS.map((segment) =>
    segment.kind === 'line'
      ? `L${segment.to.x} ${segment.to.y}`
      : `Q${segment.control.x} ${segment.control.y} ${segment.to.x} ${segment.to.y}`,
  ),
].join(' ');

/** 모서리 곡선 하나를 나누는 선분 수. 16개면 실제 곡선 길이와 0.1% 안으로 같다. */
const CURVE_STEPS = 16;

function quadraticPoint(from: RoutePoint, control: RoutePoint, to: RoutePoint, t: number) {
  const rest = 1 - t;
  return {
    x: rest * rest * from.x + 2 * rest * t * control.x + t * t * to.x,
    y: rest * rest * from.y + 2 * rest * t * control.y + t * t * to.y,
  };
}

function buildRoutePoints(): RoutePoint[] {
  const points = [ROUTE_START];
  let from = ROUTE_START;
  for (const segment of ROUTE_SEGMENTS) {
    if (segment.kind === 'line') {
      points.push(segment.to);
    } else {
      for (let step = 1; step <= CURVE_STEPS; step += 1) {
        points.push(quadraticPoint(from, segment.control, segment.to, step / CURVE_STEPS));
      }
    }
    from = segment.to;
  }
  return points;
}

const ROUTE_POINTS = buildRoutePoints();

/** 출발점에서 각 점까지의 누적 길이. */
const ROUTE_DISTANCES = ROUTE_POINTS.reduce<number[]>((distances, point, index) => {
  if (index === 0) return [0];
  const previous = ROUTE_POINTS[index - 1];
  distances.push(distances[index - 1] + Math.hypot(point.x - previous.x, point.y - previous.y));
  return distances;
}, []);

export const ROUTE_LENGTH = ROUTE_DISTANCES[ROUTE_DISTANCES.length - 1];

function clampRatio(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

/** 경로 길이 비율(0 = 가게, 1 = 집)에 있는 점. */
export function pointOnRoute(progress: number): RoutePoint {
  const target = clampRatio(progress) * ROUTE_LENGTH;
  const nextIndex = ROUTE_DISTANCES.findIndex((distance) => distance >= target);
  if (nextIndex <= 0) return { ...ROUTE_POINTS[0] };
  const from = ROUTE_POINTS[nextIndex - 1];
  const to = ROUTE_POINTS[nextIndex];
  const segmentLength = ROUTE_DISTANCES[nextIndex] - ROUTE_DISTANCES[nextIndex - 1];
  const t = segmentLength === 0 ? 0 : (target - ROUTE_DISTANCES[nextIndex - 1]) / segmentLength;
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
}

/** 배송 중 단계가 시작할 때와 도착할 때의 경로 위치. 트럭은 가게를 막 떠난 곳에서 집 바로 앞까지 간다(프로토타입 .1 → .95). */
const PROGRESS_AT_SHIPPING = 0.1;
const PROGRESS_AT_ARRIVAL = 0.95;

const SHIPPING_SPAN_MS = DELIVERY_STAGE_AFTER_MS.arrived - DELIVERY_STAGE_AFTER_MS.shipping;
const SECOND_MS = 1000;

/** 주문 후 경과 시간에 맞는 트럭 위치(경로 길이 비율). 배송 중 단계(DELIVERY_STAGE_AFTER_MS의 shipping~arrived) 동안 일정한 속도로 움직인다. */
export function routeProgressAt(elapsedMs: number): number {
  const ratio = clampRatio((elapsedMs - DELIVERY_STAGE_AFTER_MS.shipping) / SHIPPING_SPAN_MS);
  return PROGRESS_AT_SHIPPING + ratio * (PROGRESS_AT_ARRIVAL - PROGRESS_AT_SHIPPING);
}

/**
 * 남은 시간 칩의 초("약 N초 뒤 도착"). 도착(DELIVERY_STAGE_AFTER_MS.arrived)까지 남은 초를 올림하고 1초 아래로 내려가지 않는다(프로토타입과 같다).
 * 경과 시간을 알 수 없으면 배송 중 단계 전체 길이로 본다(3.5초 구간이면 "약 4초").
 */
export function arrivalEtaSecondsAt(elapsedMs: number): number {
  if (Number.isNaN(elapsedMs)) return Math.ceil(SHIPPING_SPAN_MS / SECOND_MS);
  return Math.max(1, Math.ceil((DELIVERY_STAGE_AFTER_MS.arrived - elapsedMs) / SECOND_MS));
}
