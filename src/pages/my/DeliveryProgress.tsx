import { cx } from '../../components/ui/classNames';
import { DeliveryScene } from './deliveryScene/DeliveryScene';
import { DELIVERY_STAGES, type DeliveryStage } from './deliveryStatus';

/**
 * 배송 진행 블록(장면 + 제목·설명 + 진행 막대)의 데스크톱 최대 폭 560px(max-w-140 = 35rem, 기존 간격 단위)이고 카드 안에서 가운데에 둔다.
 * ROC-293 사용자 피드백으로 정한 값이다(1440에서 장면이 1118×621로 너무 크다는 의견). 사용자 확인 전이라 바뀔 수 있으니 이 상수만 고친다.
 * 카드 안쪽 폭이 이보다 좁으면(모바일) 폭 전체를 쓴다. 장면은 이 폭에서 360×200 비율을 지켜 최대 560×311이다.
 * 주문 내역(머리 줄·품목·금액)은 카드 폭 그대로다. Tailwind가 클래스를 문자열로 찾으므로 전체 클래스 이름을 적는다.
 */
const DELIVERY_PROGRESS_WIDTH_CLASS = 'mx-auto w-full max-w-140';

export interface DeliveryProgressProps {
  stage: DeliveryStage;
  /** 주문 시각. 배송 중 지도의 트럭 위치·남은 시간을 경과 시간으로 계산한다. */
  createdAt: string;
  /** 시각을 고정할 때(화면 상태 미리보기·테스트) 그 시각(ms). 없으면 지도가 지금 시각으로 움직인다. */
  fixedNow?: number;
  className?: string;
}

/**
 * 주문 카드의 가상 배송 진행(ROC-293, Figma Delivery Progress 조합안 681:427): 단계별 장면 + 제목·설명 + 5칸 진행 막대.
 * 가상 배송 단계는 화면에서 계산한다(ADR-051). 제목·설명 문구는 DELIVERY_STAGES 그대로이고 장면 아래에 둔다.
 * 진행 막대는 지금 단계까지 채우고 지금 단계 이름은 Bold다. 지금 단계는 aria-current="step"으로도 알린다.
 * 단계가 1초마다 바뀔 수 있어 live region은 쓰지 않는다(화면 읽기 프로그램이 매초 읽지 않게). 장면은 꾸밈이라 숨긴다.
 * 이름은 break-keep으로 단어 단위 줄바꿈한다(칸 폭을 넘는 이름이 단어 중간에서 끊기지 않게). 390px에서는 5개 이름이 모두 한 줄에 들어간다.
 * 블록은 최대 폭을 두고 가운데에 둔다(DELIVERY_PROGRESS_WIDTH_CLASS).
 */
export function DeliveryProgress({ stage, createdAt, fixedNow, className }: DeliveryProgressProps) {
  const currentIndex = DELIVERY_STAGES.findIndex((info) => info.stage === stage);
  const current = DELIVERY_STAGES[currentIndex];

  return (
    <div
      data-testid="delivery-progress"
      className={cx('flex flex-col gap-3', DELIVERY_PROGRESS_WIDTH_CLASS, className)}
    >
      <DeliveryScene stage={stage} createdAt={createdAt} fixedNow={fixedNow} />
      <div data-testid="delivery-copy" className="flex flex-col">
        <p className="text-panel text-fg">{current.label}</p>
        <p className="text-delivery-desc text-sub">{current.message}</p>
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
