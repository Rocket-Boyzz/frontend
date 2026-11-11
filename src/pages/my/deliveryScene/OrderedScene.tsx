import type { CSSProperties } from 'react';
import { SceneTitle } from './SceneTitle';

/** 원 둘레(반지름 40 ≈ 251)와 체크 길이보다 조금 긴 점선 길이. 이만큼 밀어 두었다가 그린다(프로토타입 .ringc·.tick). */
const RING_DASH = 252;
const TICK_DASH = 60;

/**
 * 주문 완료 모션 그래픽(Figma 681:145). 보라 화면이 원형으로 닦이며 나타나고(DeliveryScene),
 * 큰 제목이 글자마다 아래에서 올라오며, 오른쪽에 원이 그려진 뒤 체크가 그려진다(한 번). 번호 표기는 없다.
 * 그림 좌표는 Figma 정지 화면(원 중심 292,100 반지름 40, 체크 274,101 → 310,87)이다.
 */
export function OrderedScene({ label }: { label: string }) {
  return (
    <>
      <svg viewBox="0 0 360 200" className="absolute inset-0 size-full">
        <rect width="360" height="200" className="fill-primary" />
        <circle
          cx="292"
          cy="100"
          r="40"
          // 12시 방향부터 그린다.
          transform="rotate(-90 292 100)"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={RING_DASH}
          className="animate-scene-draw-ring fill-none stroke-on-primary"
          style={{ '--scene-dash': RING_DASH } as CSSProperties}
        />
        <path
          d="M274 101l12 12 24-26"
          strokeWidth="9"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={TICK_DASH}
          className="animate-scene-draw-tick fill-none stroke-point"
          style={{ '--scene-dash': TICK_DASH } as CSSProperties}
        />
      </svg>
      <SceneTitle text={label} entrance="rise" className="text-on-primary" />
    </>
  );
}
