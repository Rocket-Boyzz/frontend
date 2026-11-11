import type { VirtualOrder } from '../../api/virtualOrders';
import { formatPrice } from '../../components/shop/formatPrice';
import { memo } from 'react';
import type { DeliveryStage } from './deliveryStatus';
import { DeliveryProgress } from './DeliveryProgress';
import { formatOrderItemLine, formatOrderTime } from './orderFormat';
import { useIsDeliveryProgressHidden } from './useIsDeliveryProgressHidden';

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
    <article className="flex flex-col gap-3 rounded-md border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center gap-x-2">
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
      <ul className="text-body-sm text-fg2">
        {order.items.map((item) => (
          <li key={item.productId}>{formatOrderItemLine(item)}</li>
        ))}
      </ul>
      <div className="flex items-center justify-between gap-3">
        <p className="text-body-sm text-sub">결제 금액 (가상) · 실제 지출 0원</p>
        <p className="text-body-strong text-fg">{formatPrice(order.totalAmount)}</p>
      </div>
    </article>
  );
});
