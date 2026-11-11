import skyDawnImage from '../../assets/orders/sky-dawn.svg';
import skyNightImage from '../../assets/orders/sky-night.svg';
import { cx } from '../../components/ui/classNames';
import { DELIVERY_STAGES, type DeliveryStage } from './deliveryStatus';

/*
 * 단계별 하늘(Figma Delivery Progress 450:242의 sky). 그라데이션·해 위치·별 이미지가 단계마다 다르다.
 * 해는 가로 가운데에서 단계가 갈수록 올라오고, 도착 단계는 낮 하늘이라 해 색·수평선 색이 바뀐다.
 * 글자는 밤·새벽 하늘(주문 완료~배송 출발)에서는 흰색, 아래쪽이 밝은 배송 중·도착에서는 어두운 색(delivery-sky-text-day)이다.
 * 글자 대비 4.5:1을 지키려고 배송 출발은 남색 구간을 길게(via 80%), 배송 중은 주황 정지점을 위로(via 30%) 올렸다.
 * 별 이미지는 밤(주문 완료·상품 담는 중)과 새벽(배송 출발·배송 중)이 다르고(별 투명도 0.7 / 0.25), 도착에는 없다.
 * Tailwind가 클래스 이름을 문자열 그대로 찾으므로 단계마다 전체 클래스를 적는다.
 */
interface SkyStyle {
  gradient: string;
  sun: string;
  horizon: string;
  text: string;
  stars?: string;
}

const SKY_STYLE: Record<DeliveryStage, SkyStyle> = {
  ordered: {
    gradient: 'bg-linear-to-b from-sky-navy-950 to-sky-navy-850',
    sun: '-bottom-17.5 bg-delivery-sun',
    horizon: 'bg-delivery-horizon',
    text: 'text-on-ink',
    stars: skyNightImage,
  },
  packing: {
    gradient: 'bg-linear-to-b from-sky-navy-900 to-sky-navy-800',
    sun: '-bottom-13 bg-delivery-sun',
    horizon: 'bg-delivery-horizon',
    text: 'text-on-ink',
    stars: skyNightImage,
  },
  departed: {
    gradient: 'bg-linear-to-b from-sky-navy-850 via-sky-navy-700 via-80% to-sky-coral-500',
    sun: '-bottom-8 bg-delivery-sun',
    horizon: 'bg-delivery-horizon',
    text: 'text-on-ink',
    stars: skyDawnImage,
  },
  shipping: {
    gradient: 'bg-linear-to-b from-sky-navy-700 via-sky-coral-400 via-30% to-sky-peach-300',
    sun: '-bottom-3.5 bg-delivery-sun',
    horizon: 'bg-delivery-horizon',
    text: 'text-delivery-sky-text-day',
    stars: skyDawnImage,
  },
  arrived: {
    gradient: 'bg-linear-to-b from-sky-dawn-300 via-sky-dawn-200 via-55% to-sky-dawn-50',
    sun: 'bottom-5.5 bg-delivery-sun-day',
    horizon: 'bg-sky-navy-850',
    text: 'text-delivery-sky-text-day',
  },
};

export interface DeliveryProgressProps {
  stage: DeliveryStage;
  className?: string;
}

/**
 * 주문 카드의 가상 배송 진행(Figma Delivery Progress 450:242): 하늘 배너 + 5칸 진행 막대. 가상 배송 단계는 화면에서 계산한다(ADR-051).
 * 진행 막대는 지금 단계까지 채우고 지금 단계 이름은 Bold다. 지금 단계는 aria-current="step"으로도 알린다.
 * 단계가 1초마다 바뀔 수 있어 live region은 쓰지 않는다(화면 읽기 프로그램이 매초 읽지 않게).
 * 이름은 break-keep으로 단어 단위 줄바꿈한다(칸 폭을 넘는 이름이 단어 중간에서 끊기지 않게). 390px에서는 5개 이름이 모두 한 줄에 들어간다.
 */
export function DeliveryProgress({ stage, className }: DeliveryProgressProps) {
  const currentIndex = DELIVERY_STAGES.findIndex((info) => info.stage === stage);
  const current = DELIVERY_STAGES[currentIndex];
  const sky = SKY_STYLE[stage];

  return (
    <div className={cx('flex flex-col gap-3', className)}>
      <div
        data-testid="delivery-sky"
        className={cx(
          'relative flex h-21 flex-col items-start justify-end overflow-clip rounded-md px-3.5 py-2.5',
          sky.gradient,
        )}
      >
        {sky.stars && (
          // 별 이미지는 폭에 맞춰 늘어난다(SVG preserveAspectRatio="none").
          <img src={sky.stars} alt="" className="absolute inset-0 block size-full max-w-none" />
        )}
        <div
          aria-hidden="true"
          className={cx(
            'absolute left-1/2 size-11.5 -translate-x-1/2 rounded-full shadow-delivery-sun',
            sky.sun,
          )}
        />
        <div aria-hidden="true" className={cx('absolute inset-x-0 bottom-0 h-px', sky.horizon)} />
        <p className={cx('relative text-panel', sky.text)}>{current.label}</p>
        <p className={cx('relative text-delivery-desc opacity-90', sky.text)}>{current.message}</p>
      </div>
      <ol aria-label="배송 진행" className="flex items-start gap-1">
        {DELIVERY_STAGES.map((info, index) => {
          const isReached = index <= currentIndex;
          const isCurrent = index === currentIndex;
          return (
            <li
              key={info.stage}
              aria-current={isCurrent ? 'step' : undefined}
              className="flex min-w-0 flex-1 flex-col items-center gap-1.5"
            >
              <div
                data-bar
                aria-hidden="true"
                className={cx('h-1 w-full rounded-hair', isReached ? 'bg-point' : 'bg-line')}
              />
              <span
                data-step-name
                className={cx(
                  'w-full text-center text-delivery-step break-keep',
                  isReached ? 'text-fg' : 'text-cap',
                  isCurrent && 'font-bold',
                )}
              >
                {info.label}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
