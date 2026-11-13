import { DeliveryTruck } from './DeliveryTruck';

/** 체크가 나타나는 때(트럭이 멈추고 상자가 내려앉은 뒤, 프로토타입 1.8초). */
const CHECK_DELAY_S = 1.8;
/** 체크 원 반지름 15와, 그 안의 체크 표시(프로토타입 check(15): 반지름 비율로 만든 경로·선 굵기 15 × 0.22). */
const CHECK_RADIUS = 15;
const CHECK_MARK_PATH = 'M-6.3 0.3l4.5 4.5 8.25-9';
const CHECK_MARK_WIDTH = 3.3;

/**
 * 도착 장면(Figma 681:375). 트럭이 들어와 멈추고(바퀴 두 바퀴), 상자가 문 앞으로 튀어 가고, 초록 체크가 나타난다. 0원 태그는 없다.
 * 기본 모습은 Figma 정지 화면(트럭 정차, 상자는 문 앞, 체크 보임)이다.
 */
export function ArrivedScene() {
  return (
    <svg viewBox="0 0 360 200" className="absolute inset-0 size-full">
      <rect width="360" height="200" className="fill-scene-sand" />
      <rect y="158" width="360" height="42" className="fill-scene-ground" />
      <rect x="236" y="58" width="112" height="100" className="fill-surface" />
      <path d="M224 62 292 16 360 62Z" className="fill-primary" />
      <rect x="262" y="90" width="44" height="68" rx="4" className="fill-scene-navy" />
      <circle cx="298" cy="126" r="3" className="fill-point" />
      <rect x="316" y="94" width="22" height="22" rx="3" className="fill-scene-peach" />
      <rect x="254" y="156" width="60" height="7" rx="3.5" className="fill-point-ink" />
      <g transform="translate(58 104)">
        <g className="animate-scene-arrive">
          <DeliveryTruck wheelClassName="animate-scene-wheel-stop" />
        </g>
      </g>
      {/* 상자는 문 앞(262,136)이 기본 위치이고, 상자 왼쪽 위를 기준으로 작아졌다 커진다. */}
      <g transform="translate(262 136)">
        <g className="animate-scene-hop origin-top-left transform-fill">
          <rect width="24" height="20" rx="3" className="fill-point" />
          <rect x="10" width="4" height="20" className="fill-point-ink" />
        </g>
      </g>
      <g transform="translate(316 74)">
        <g
          className="animate-scene-pop origin-center transform-fill"
          style={{ animationDelay: `${CHECK_DELAY_S}s` }}
        >
          <circle r={CHECK_RADIUS} className="fill-scene-green" />
          <path
            d={CHECK_MARK_PATH}
            strokeWidth={CHECK_MARK_WIDTH}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="fill-none stroke-surface"
          />
        </g>
      </g>
    </svg>
  );
}
