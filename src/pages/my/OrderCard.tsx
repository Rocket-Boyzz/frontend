import type { VirtualOrder } from '../../api/virtualOrders';
import { formatPrice } from '../../components/shop/formatPrice';
import { Badge, type BadgeTone } from '../../components/ui';
import { DELIVERY_STATUS_LABEL, type DeliveryStatus, deliveryStatusOf } from './deliveryStatus';
import { formatOrderItemLine, formatOrderTime } from './orderFormat';

/** 단계별 배지 색(Figma Badge 29:41: 결제 완료=정보, 배송 중=승인 대기, 배송 완료=가상 주문 완료와 같은 색). */
const DELIVERY_BADGE_TONE: Record<DeliveryStatus, BadgeTone> = {
  paid: 'info',
  shipping: 'point',
  delivered: 'success',
};

interface OrderCardProps {
  order: VirtualOrder;
  /** 가상 배송 단계를 정할 현재 시각. */
  now: number | Date;
}

/**
 * 주문 카드(Figma Order Card 94:170, 모바일 108:1396의 카드).
 * 주문 당시 상품명·가격·수량(FR-049)을 카드 안 품목 줄로 보여 준다. 별도 상세 화면은 없다.
 * 오른쪽 위 배지는 주문 시각과 현재 시각으로 계산한 가상 배송 단계다(deliveryStatus.ts).
 * 주문 시각과 결제 수단은 모바일에서 연도와 "(가상)"을 뺀다(Figma 108:1396 "10.28 14:22 · 새벽카드").
 * payLabel이 없으면 결제 수단 부분을 통째로 뺀다.
 */
export function OrderCard({ order, now }: OrderCardProps) {
  const time = formatOrderTime(order.createdAt);
  const status = deliveryStatusOf(order.createdAt, now);

  return (
    <article className="flex flex-col gap-3 rounded-md border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center gap-x-2">
        <h3 className="text-body-strong whitespace-nowrap text-fg">주문번호 {order.orderNo}</h3>
        <p className="min-w-px flex-1 text-caption text-cap">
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
        <Badge tone={DELIVERY_BADGE_TONE[status]}>{DELIVERY_STATUS_LABEL[status]}</Badge>
      </div>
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
}
