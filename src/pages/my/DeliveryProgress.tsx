import { cx } from '../../components/ui/classNames';
import { DeliveryScene } from './deliveryScene/DeliveryScene';
import { DELIVERY_STAGES, type DeliveryStage } from './deliveryStatus';

/**
 * 배송 진행 블록(장면 + 제목·설명 + 진행 막대)의 xl(1280px) 미만 최대 폭 560px(max-w-140 = 35rem, 기존 간격 단위)이고 카드 안에서 가운데에 둔다.
 * ROC-293 사용자 피드백으로 정한 값이다(장면이 카드 폭만큼 커지면 너무 크다는 의견). 사용자 확인 전이라 바뀔 수 있으니 이 상수만 고친다.
 * 카드 안쪽 폭이 이보다 좁으면(모바일) 폭 전체를 쓴다. 장면은 이 폭에서 360×200 비율을 지켜 최대 560×311이다.
 * xl 이상(데스크톱)은 이 블록 상자를 없애고(xl:contents) 장면·제목·설명·진행 막대가 OrderCard의 2단 격자에 바로 놓인다(OrderCard의 TWO_COLUMN 상수).
 * 주문 내역(머리 줄·품목·금액)은 카드 폭 그대로다. Tailwind가 클래스를 문자열로 찾으므로 전체 클래스 이름을 적는다.
 */
const DELIVERY_PROGRESS_WIDTH_CLASS = 'mx-auto w-full max-w-140 xl:contents';
/** singleColumn일 때 폭: 2단 격자로 풀지 않고(xl:contents 없음) 카드 폭을 쓴다. 랜딩의 모바일 모양 장식 카드가 데스크톱 너비에서도 한 단이어야 해서 둔다. */
const SINGLE_COLUMN_WIDTH_CLASS = 'w-full';

/**
 * xl 이상 카드 안 2단 격자(OrderCard)에서 놓이는 자리. 장면은 왼쪽 단의 2~5행을 차지하고 위에서부터 놓이며(비율을 지키려고 늘리지 않는다),
 * 제목·설명과 진행 막대는 오른쪽 단의 2·3행이다(품목 줄 4행, 결제 금액 줄 5행은 OrderCard). 문서 순서는 모바일 읽기 순서와 같고 시각 배치만 바뀐다.
 */
const SCENE_SLOT_CLASS = 'xl:col-start-1 xl:row-start-2 xl:row-span-4 xl:self-start';
const COPY_SLOT_CLASS = 'xl:col-start-2 xl:row-start-2';
const TRACK_SLOT_CLASS = 'xl:col-start-2 xl:row-start-3';

export interface DeliveryProgressProps {
  stage: DeliveryStage;
  /** 주문 시각. 배송 중 지도의 트럭 위치·남은 시간을 경과 시간으로 계산한다. */
  createdAt: string;
  /** 시각을 고정할 때(화면 상태 미리보기·테스트) 그 시각(ms). 없으면 지도가 지금 시각으로 움직인다. */
  fixedNow?: number;
  /** true면 xl 이상에서도 2단 격자에 놓지 않고 장면·문구·진행 막대를 세로 한 단으로 쌓는다(OrderCard singleColumn). */
  singleColumn?: boolean;
  className?: string;
}

/**
 * 주문 카드의 가상 배송 진행(ROC-293, Figma Delivery Progress 조합안 681:427): 단계별 장면 + 제목·설명 + 5칸 진행 막대.
 * 가상 배송 단계는 화면에서 계산한다(ADR-051). 제목·설명 문구는 DELIVERY_STAGES 그대로이고 장면 아래에 둔다.
 * 진행 막대는 지금 단계까지 채우고 지금 단계 이름은 Bold다. 지금 단계는 aria-current="step"으로도 알린다.
 * 단계가 몇 초마다 바뀔 수 있어(전환 시각 3.5초 간격) live region은 쓰지 않는다(화면 읽기 프로그램이 매초 읽지 않게). 장면은 꾸밈이라 숨긴다.
 * 이름은 break-keep으로 단어 단위 줄바꿈한다(칸 폭을 넘는 이름이 단어 중간에서 끊기지 않게). 390px에서는 5개 이름이 모두 한 줄에 들어간다.
 * 블록은 xl 미만에서 최대 폭을 두고 가운데에 두고, xl 이상에서는 카드 2단 격자에 놓인다(DELIVERY_PROGRESS_WIDTH_CLASS).
 */
export function DeliveryProgress({
  stage,
  createdAt,
  fixedNow,
  singleColumn = false,
  className,
}: DeliveryProgressProps) {
  const currentIndex = DELIVERY_STAGES.findIndex((info) => info.stage === stage);
  const current = DELIVERY_STAGES[currentIndex];

  return (
    <div
      data-testid="delivery-progress"
      className={cx(
        'flex flex-col gap-3',
        singleColumn ? SINGLE_COLUMN_WIDTH_CLASS : DELIVERY_PROGRESS_WIDTH_CLASS,
        className,
      )}
    >
      <div className={singleColumn ? undefined : SCENE_SLOT_CLASS}>
        <DeliveryScene stage={stage} createdAt={createdAt} fixedNow={fixedNow} />
      </div>
      <div
        data-testid="delivery-copy"
        className={cx('flex flex-col', !singleColumn && COPY_SLOT_CLASS)}
      >
        <p className="text-panel text-fg">{current.label}</p>
        <p className="text-delivery-desc text-sub">{current.message}</p>
      </div>
      <ol
        aria-label="배송 진행"
        className={cx('flex items-start gap-1', !singleColumn && TRACK_SLOT_CLASS)}
      >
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
