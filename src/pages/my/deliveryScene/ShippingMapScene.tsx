import { useLayoutEffect, useRef, useState } from 'react';
import { DeliveryTruck } from './DeliveryTruck';
import { arrivalEtaSecondsAt, pointOnRoute, ROUTE_PATH, routeProgressAt } from './deliveryRoute';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

interface MapBlock {
  x: number;
  y: number;
  width: number;
  height: number;
  rx: number;
  fill: 'park' | 'water' | 'building';
}

/** 지도 칸(길 사이 구역)의 x·y 범위와 길 위치(프로토타입 mapMarkup). 지도 좌표는 360×220이다. */
const BLOCK_COLUMNS = [
  [0, 52],
  [68, 142],
  [158, 242],
  [258, 312],
  [328, 360],
] as const;
const BLOCK_ROWS = [
  [0, 42],
  [58, 102],
  [118, 162],
  [178, 220],
] as const;
const ROAD_YS = [50, 110, 170] as const;
const ROAD_XS = [60, 150, 250, 320] as const;
const PARK_CELL = { column: 1, row: 1 } as const;
const WATER_CELL = { column: 3, row: 2 } as const;

/** 구역마다 건물 1~3채를 높이를 조금씩 달리해 채운다. 공원·물 구역은 한 덩어리다. */
function buildMapBlocks(): MapBlock[] {
  const blocks: MapBlock[] = [];
  BLOCK_COLUMNS.forEach(([x0, x1], column) => {
    BLOCK_ROWS.forEach(([y0, y1], row) => {
      const isPark = column === PARK_CELL.column && row === PARK_CELL.row;
      const isWater = column === WATER_CELL.column && row === WATER_CELL.row;
      if (isPark || isWater) {
        blocks.push({
          x: x0 + 3,
          y: y0 + 3,
          width: x1 - x0 - 6,
          height: y1 - y0 - 6,
          rx: isPark ? 8 : 14,
          fill: isPark ? 'park' : 'water',
        });
        return;
      }
      const width = x1 - x0 - 10;
      const height = y1 - y0 - 10;
      const count = width > 60 ? 3 : width > 30 ? 2 : 1;
      const buildingWidth = (width - (count - 1) * 4) / count;
      for (let index = 0; index < count; index += 1) {
        const top = ((column + row + index) % 3) * 5;
        blocks.push({
          x: x0 + 5 + index * (buildingWidth + 4),
          y: y0 + 5 + top,
          width: buildingWidth,
          height: height - top,
          rx: 3,
          fill: 'building',
        });
      }
    });
  });
  return blocks;
}

const MAP_BLOCKS = buildMapBlocks();

const BLOCK_FILL_CLASS: Record<MapBlock['fill'], string> = {
  park: 'fill-map-park',
  water: 'fill-map-water',
  building: 'fill-map-block',
};

/** 장소 이름(Figma Label/Badge 11 Bold). 지도 바탕색 테두리를 둘러 길·건물 위에서도 읽힌다. */
function PlaceLabel({ y, children }: { y: number; children: string }) {
  return (
    <text
      y={y}
      textAnchor="middle"
      fontSize="11"
      fontWeight="700"
      letterSpacing="-0.2"
      strokeWidth="3"
      paintOrder="stroke"
      className="fill-fg stroke-map-land"
    >
      {children}
    </text>
  );
}

/** 가게 그림(76×72 좌표). 지도에서는 출발점 원 안에 작게 넣는다. */
function StoreIcon() {
  return (
    <>
      <rect x="8" y="24" width="60" height="48" rx="4" className="fill-surface" />
      <path d="M4 12a6 6 0 0 1 6-6h56a6 6 0 0 1 6 6v14H4V12Z" className="fill-point" />
      <rect x="17.6" y="6" width="13.6" height="20" className="fill-scene-cream" />
      <rect x="44.8" y="6" width="13.6" height="20" className="fill-scene-cream" />
      {[10.8, 24.4, 38, 51.6, 65.2].map((cx, index) => (
        <circle
          key={cx}
          cx={cx}
          cy="26"
          r="6.8"
          className={index % 2 ? 'fill-scene-cream' : 'fill-point'}
        />
      ))}
      <rect x="16" y="40" width="18" height="16" rx="3" className="fill-scene-peach" />
      <rect x="42" y="40" width="18" height="32" rx="3" className="fill-primary" />
    </>
  );
}

/** 동작 줄이기 설정일 때 트럭을 옮기는 간격. 매 프레임 미끄러지듯 움직이지 않고 1초마다 자리만 바꾼다. */
const REDUCED_MOTION_TICK_MS = 1000;

/** 정지 화면(동작 줄이기)의 빛 번짐 크기·진하기. Figma 681:260 정지 화면 값(마커 반지름 23·0.35, 집 반지름 18·0.25)이다. */
const MARKER_HALO_STILL = { scale: 23 / 15, opacity: 0.35 };
const HOME_RING_STILL = { scale: 18 / 12, opacity: 0.25 };

interface ShippingMapSceneProps {
  createdAt: string;
  /** 시각을 고정할 때(미리보기·테스트) 그 시각. 없으면 지금 시각으로 계속 움직인다. */
  fixedNow?: number;
}

/**
 * 배송 중 가상 지도(Figma 681:260). 가상 동네 지도에서 트럭 마커가 가게에서 집으로 경로를 따라 움직이고, 지나온 길은 실선으로 채운다.
 * 위치와 남은 시간은 주문 후 경과 시간으로 계산한다(deliveryRoute.ts). 목록은 다음 단계 전환 시각에만 다시 그리므로,
 * 트럭은 이 장면 안에서 requestAnimationFrame으로 DOM 속성만 바꿔 부드럽게 옮긴다(카드·목록은 다시 그리지 않는다).
 * 남은 시간 칩은 집 핀(오른쪽 위)을 가리지 않게 오른쪽 아래에 둔다. "가상 지도" 칩은 실제 위치로 오해하지 않게 하는 표기다.
 */
export function ShippingMapScene({ createdAt, fixedNow }: ShippingMapSceneProps) {
  const reducedMotion = usePrefersReducedMotion();
  const markerRef = useRef<SVGGElement>(null);
  const traveledRef = useRef<SVGPathElement>(null);
  const createdMs = Date.parse(createdAt);
  const [liveEtaSeconds, setLiveEtaSeconds] = useState(() =>
    arrivalEtaSecondsAt(Date.now() - createdMs),
  );
  const etaSeconds =
    fixedNow === undefined ? liveEtaSeconds : arrivalEtaSecondsAt(fixedNow - createdMs);

  // 트럭 위치는 React가 아니라 여기서만 정한다(속성을 JSX에 두면 칩이 바뀌어 다시 그릴 때 이전 위치로 되돌아간다).
  // 첫 그림 전에 자리를 잡도록 layout effect를 쓴다.
  useLayoutEffect(() => {
    function placeTruck(now: number) {
      const progress = routeProgressAt(now - createdMs);
      const point = pointOnRoute(progress);
      markerRef.current?.setAttribute(
        'transform',
        `translate(${point.x.toFixed(1)} ${point.y.toFixed(1)})`,
      );
      traveledRef.current?.setAttribute('stroke-dashoffset', String(1 - progress));
    }
    function tick() {
      const now = Date.now();
      placeTruck(now);
      setLiveEtaSeconds(arrivalEtaSecondsAt(now - createdMs));
    }

    if (fixedNow !== undefined) {
      placeTruck(fixedNow);
      return;
    }
    placeTruck(Date.now());
    if (reducedMotion) {
      const timerId = setInterval(tick, REDUCED_MOTION_TICK_MS);
      return () => clearInterval(timerId);
    }
    let frameId = requestAnimationFrame(function step() {
      tick();
      frameId = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frameId);
  }, [createdMs, fixedNow, reducedMotion]);

  return (
    <>
      <svg
        viewBox="0 0 360 220"
        // 장면(360×200)보다 지도가 20 높아 위아래 10씩 잘린다(Figma art top -10).
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 size-full"
      >
        <rect width="360" height="220" className="fill-map-land" />
        {MAP_BLOCKS.map((block) => (
          <rect
            key={`${block.x}-${block.y}`}
            x={block.x}
            y={block.y}
            width={block.width}
            height={block.height}
            rx={block.rx}
            className={BLOCK_FILL_CLASS[block.fill]}
          />
        ))}
        <g strokeWidth="16" className="fill-none stroke-surface">
          {ROAD_YS.map((y) => (
            <path key={`h${y}`} d={`M0 ${y}H360`} />
          ))}
          {ROAD_XS.map((x) => (
            <path key={`v${x}`} d={`M${x} 0V220`} />
          ))}
        </g>
        <path
          d={ROUTE_PATH}
          strokeOpacity="0.3"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray="1 9"
          className="fill-none stroke-primary"
        />
        <path
          ref={traveledRef}
          data-map-traveled=""
          d={ROUTE_PATH}
          // 길이를 1로 두고 지나온 비율만큼만 실선을 보인다(stroke-dashoffset = 1 - 비율).
          pathLength="1"
          strokeDasharray="1"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="fill-none stroke-primary"
        />
        <g transform="translate(28 170)">
          <circle r="15" strokeWidth="3" className="fill-surface stroke-point" />
          <g transform="translate(-9.5 -9.5) scale(0.25)">
            <StoreIcon />
          </g>
          <PlaceLabel y={28}>내일의 장</PlaceLabel>
        </g>
        <g data-map-home="" transform="translate(304 50)">
          <circle
            r="12"
            opacity={HOME_RING_STILL.opacity}
            className="animate-scene-ring origin-center transform-fill fill-primary"
            style={{ transform: `scale(${HOME_RING_STILL.scale})` }}
          />
          <path
            d="M0 0C-9-10-13-15-13-21a13 13 0 0 1 26 0c0 6-4 11-13 21Z"
            className="fill-primary"
          />
          <path d="M0-28l-7 6h2v6h10v-6h2Z" className="fill-surface" />
          <PlaceLabel y={16}>우리 집</PlaceLabel>
        </g>
        <g ref={markerRef} data-map-marker="">
          <circle
            r="15"
            opacity={MARKER_HALO_STILL.opacity}
            className="animate-scene-halo origin-center transform-fill fill-point"
            style={{ transform: `scale(${MARKER_HALO_STILL.scale})` }}
          />
          <circle r="15" strokeWidth="2.5" className="fill-surface stroke-primary" />
          <g transform="translate(-11.5 -8) scale(0.255)">
            <DeliveryTruck />
          </g>
        </g>
      </svg>
      <span className="scene-chip top-1/20 left-1/36 bg-surface text-cap">가상 지도</span>
      <span className="scene-chip right-1/36 bottom-1/20 bg-surface text-fg">
        약 {etaSeconds}초 뒤 도착
      </span>
    </>
  );
}
