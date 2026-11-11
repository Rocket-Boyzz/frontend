import { cx } from '../../../components/ui/classNames';

/** 바퀴 중심 x(트럭 좌표). */
const WHEEL_CENTERS_X = [20, 70] as const;

interface DeliveryTruckProps {
  /** 바퀴 회전 애니메이션. 없으면 바퀴가 멈춰 있다(지도 마커). */
  wheelClassName?: string;
}

/**
 * 가상 배송 장면의 트럭(ROC-293). 모든 단계에서 같은 그림이다(프로토타입 truck(), Figma 681:216·681:260·681:375).
 * 트럭 좌표는 92×60이고, 쓰는 곳에서 transform으로 놓고 크기를 맞춘다. 바퀴는 타이어와 가운데 허브 원뿐이다(스포크 없음).
 */
export function DeliveryTruck({ wheelClassName }: DeliveryTruckProps) {
  return (
    <g data-truck="">
      <rect x="2" y="4" width="54" height="40" rx="6" className="fill-surface" />
      <rect x="2" y="28" width="54" height="8" className="fill-point" />
      <circle cx="29" cy="16" r="6" className="fill-scene-orange" />
      <path
        d="M58 16h16.4a6 6 0 0 1 5 2.7l7.6 11.4a6 6 0 0 1 1 3.3V44H58V16Z"
        className="fill-primary"
      />
      <path d="M64 22h10.4l6.4 9.6H64V22Z" className="fill-tint" />
      <rect x="0" y="42" width="90" height="6" rx="3" className="fill-ink" />
      <rect x="85" y="35" width="5" height="6" rx="2" className="fill-scene-peach" />
      {WHEEL_CENTERS_X.map((x) => (
        <g key={x} data-wheel="" className={cx('origin-center transform-fill', wheelClassName)}>
          <circle cx={x} cy="49" r="9" className="fill-ink" />
          <circle cx={x} cy="49" r="3.6" className="fill-line2" />
        </g>
      ))}
    </g>
  );
}
