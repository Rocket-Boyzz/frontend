import type { VirtualOrder } from '../../api/virtualOrders';
import { formatPrice } from '../../components/shop/formatPrice';
import { memo } from 'react';
import type { DeliveryStage } from './deliveryStatus';
import { DeliveryProgress } from './DeliveryProgress';
import { formatOrderItemLine, formatOrderTime } from './orderFormat';
import { useIsDeliveryProgressHidden } from './useIsDeliveryProgressHidden';
import { cx } from '../../components/ui/classNames';

/**
 * xl(1280px) 이상 카드 안 2단 격자: 왼쪽 장면 30rem(480px, 360×200 비율이라 480×267), 오른쪽 나머지 폭, 단 사이 간격 24px(gap-x-6, 목록 xl 간격과 같다).
 * ROC-293 사용자 결정(카드 안 2단, 먼저 해 보는 값)이라 바뀔 수 있으니 480은 이 상수 한 곳에서 바꾼다. Figma에는 이 2단 프레임이 없다.
 * 행: 1 머리 줄(두 단 전체), 2 제목·설명, 3 진행 막대, 4 품목 줄, 5 결제 금액 줄(남는 높이를 받아 오른쪽 단이 위에서부터 쌓인다).
 * 오른쪽 단은 minmax(0,1fr)라 긴 품목 줄이 넘치지 않는다. 배송 진행을 숨기는 카드는 이 격자를 쓰지 않고 한 단이다.
 * Tailwind가 클래스를 문자열로 찾으므로 전체 클래스 이름을 적는다.
 */
const TWO_COLUMN_CARD_CLASS =
  'xl:grid xl:grid-cols-[30rem_minmax(0,1fr)] xl:grid-rows-[auto_auto_auto_auto_1fr] xl:gap-x-6';
const HEAD_SPAN_CLASS = 'xl:col-span-full';
const ITEMS_SLOT_CLASS = 'xl:col-start-2 xl:row-start-4';
const TOTAL_SLOT_CLASS = 'xl:col-start-2 xl:row-start-5 xl:self-start';

interface OrderCardProps {
  order: VirtualOrder;
  /** 지금 가상 배송 단계. 부르는 쪽이 주문 시각과 현재 시각으로 계산해 넘긴다(deliveryStageOf). */
  stage: DeliveryStage;
  /** 시각을 고정할 때(화면 상태 미리보기·테스트) 그 시각(ms). 배송 중 지도가 이 시각에 멈춘다. */
  fixedNow?: number;
}

/**
 * 주문 카드(Figma Order Card 94:170, 모바일 108:1396의 카드).
 * 주문 당시 상품명·가격·수량(FR-049)을 카드 안 품목 줄로 보여 준다. 별도 상세 화면은 없다.
 * 머리 줄(주문번호·날짜·결제 수단)과 품목 줄 사이에 가상 배송 진행(단계별 장면 + 문구 + 진행 막대)을 둔다(공통 ADR-051, ROC-293).
 * 데스크톱(xl 이상)은 왼쪽 장면, 오른쪽 제목·설명·진행 막대·품목 줄·결제 금액 줄의 2단이다(TWO_COLUMN_CARD_CLASS). 문서 순서는 그대로다.
 * 처음 그릴 때 이미 도착한 주문은 배송 진행 없이 주문 내역만 보인다(useIsDeliveryProgressHidden, ROC-293).
 * 1초 갱신 때 단계가 바뀐 카드만 다시 그려지게 memo로 감싼다(order 객체·stage·fixedNow가 같으면 건너뜀).
 * 배송 중 지도의 트럭은 장면 안에서만 움직이므로 카드를 다시 그리지 않는다.
 * 주문 시각과 결제 수단은 모바일에서 연도와 "(가상)"을 뺀다(Figma 108:1396 "10.28 14:22 · 새벽카드").
 * payLabel이 없으면 결제 수단 부분을 통째로 뺀다.
 */
export const OrderCard = memo(function OrderCard({ order, stage, fixedNow }: OrderCardProps) {
  const time = formatOrderTime(order.createdAt);
  const isDeliveryProgressHidden = useIsDeliveryProgressHidden(stage);

  return (
    <article
      className={cx(
        'flex flex-col gap-3 rounded-md border border-line bg-surface p-4',
        !isDeliveryProgressHidden && TWO_COLUMN_CARD_CLASS,
      )}
    >
      <div
        className={cx(
          'flex flex-wrap items-center gap-x-2',
          !isDeliveryProgressHidden && HEAD_SPAN_CLASS,
        )}
      >
        <h3 className="text-body-strong whitespace-nowrap text-fg">주문번호 {order.orderNo}</h3>
        <p className="min-w-px flex-1 text-right text-caption text-cap">
          <time dateTime={order.createdAt}>
            <span className="max-xl:hidden">{time.year}</span>
            {time.rest}
          </time>
          {order.payLabel && (
            <>
              {' · '}
              {order.payLabel}
              <span className="max-xl:hidden">{' (가상)'}</span>
            </>
          )}
        </p>
      </div>
      {!isDeliveryProgressHidden && (
        <DeliveryProgress stage={stage} createdAt={order.createdAt} fixedNow={fixedNow} />
      )}
      <ul
        className={cx(
          'text-body-sm text-fg2',
          !isDeliveryProgressHidden && cx('min-w-0 break-words', ITEMS_SLOT_CLASS),
        )}
      >
        {order.items.map((item) => (
          <li key={item.productId}>{formatOrderItemLine(item)}</li>
        ))}
      </ul>
      <div
        className={cx(
          'flex items-center justify-between gap-3',
          !isDeliveryProgressHidden && TOTAL_SLOT_CLASS,
        )}
      >
        <p className="text-body-sm text-sub">결제 금액 (가상) · 실제 지출 0원</p>
        <p className="text-body-strong text-fg">{formatPrice(order.totalAmount)}</p>
      </div>
    </article>
  );
});
