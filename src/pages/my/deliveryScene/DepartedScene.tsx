import type { CSSProperties } from 'react';
import { DeliveryTruck } from './DeliveryTruck';
import { SceneTitle } from './SceneTitle';

interface SpeedLine {
  /** 정지 화면 x(Figma 681:216). */
  x: number;
  /** 위쪽 y. 장면 높이의 14·26·44·58·70·84%. */
  y: number;
  width: number;
  /** 한 번 흐르는 데 걸리는 초. */
  durationS: number;
  /** 흐름 위상(음수 지연). 선마다 달라야 한꺼번에 흐르지 않는다. */
  phaseS: number;
}

/** 속도선 6개. 위치·폭·길이·위상은 프로토타입 LINES(폭 30·16·38·22·30·14cqw), 정지 x는 Figma 값이다. */
const SPEED_LINES: readonly SpeedLine[] = [
  { x: 40, y: 28, width: 108, durationS: 1.1, phaseS: 0 },
  { x: 250, y: 52, width: 57.6, durationS: 0.8, phaseS: 0.3 },
  { x: 200, y: 88, width: 136.8, durationS: 1.3, phaseS: 0.1 },
  { x: 20, y: 116, width: 79.2, durationS: 0.9, phaseS: 0.5 },
  { x: 236, y: 140, width: 108, durationS: 1.2, phaseS: 0.2 },
  { x: 120, y: 168, width: 50.4, durationS: 0.7, phaseS: 0.4 },
];

/** 선이 흐르는 구간: 장면 오른쪽 밖(360)에서 왼쪽 밖(360 - 684)까지(프로토타입 left 100% → -190cqw). */
const FLY_START_X = 360;
const FLY_END_X = -324;

function speedLineStyle(line: SpeedLine) {
  return {
    '--fly-from': `${FLY_START_X - line.x}px`,
    '--fly-to': `${FLY_END_X - line.x}px`,
    animationDuration: `${line.durationS}s`,
    animationDelay: `-${line.phaseS}s`,
  } as CSSProperties;
}

/** 트럭 크기와 높이: 폭 27cqw(97.2)·위 20%(40)(프로토타입 .m2 .trk). 트럭 좌표 폭은 92다. */
const TRUCK_SCALE = 97.2 / 92;
const TRUCK_TOP = 40;
/** 정지 화면(동작 줄이기)의 트럭 x. Figma 681:216에서 트럭은 가운데쯤 멈춰 있다. */
const TRUCK_STILL_X = 132;

/**
 * 배송 출발 모션 그래픽(Figma 681:216). 어두운 화면에 속도선이 흐르고 트럭이 왼쪽에서 오른쪽으로 두 번만 지나간 뒤
 * 화면 밖에 머문다(animate-scene-pass, 1.5초 × 2회). 2.8초부터 속도선이 사라져 제목만 남는다. 제목은 글자마다 기울어져 들어온다.
 * 번호 표기는 없다. 기본 모습은 Figma 정지 화면(트럭 가운데, 속도선 보임)이다.
 */
export function DepartedScene({ label }: { label: string }) {
  return (
    <>
      <svg viewBox="0 0 360 200" className="absolute inset-0 size-full">
        <rect width="360" height="200" className="fill-ink" />
        <g data-speed-lines="" className="animate-scene-lines-out">
          {SPEED_LINES.map((line) => (
            <rect
              key={line.y}
              x={line.x}
              y={line.y}
              width={line.width}
              height="3"
              rx="1.5"
              opacity="0.7"
              className="animate-scene-fly fill-tint2"
              style={speedLineStyle(line)}
            />
          ))}
        </g>
        <g
          data-truck-pass=""
          className="animate-scene-pass origin-center transform-fill"
          style={{ transform: `translateX(${TRUCK_STILL_X}px)` }}
        >
          <g transform={`translate(0 ${TRUCK_TOP}) scale(${TRUCK_SCALE})`}>
            {/* 늘어나는 기준(가운데)을 프로토타입처럼 트럭 그림 상자(92×60) 가운데로 맞추는 빈 상자. */}
            <rect width="92" height="60" fill="none" />
            <DeliveryTruck wheelClassName="animate-scene-wheel-pass" />
          </g>
        </g>
      </svg>
      <SceneTitle text={label} entrance="slant" className="text-on-ink" />
    </>
  );
}
