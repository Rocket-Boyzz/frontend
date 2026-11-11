import { useState } from 'react';
import type { VirtualOrder } from '../../api/virtualOrders';
import { MyPage } from '../my/MyPage';
import { DELIVERY_STAGE_AFTER_MS } from '../my/deliveryStatus';
import { MOCK_VIRTUAL_ORDERS } from '../my/myOrderMocks';

const HALF_SECOND_MS = 500;

/**
 * 미리보기를 연 순간 주문 후 경과 시간(ms). 주문 완료·상품 담는 중·배송 출발·배송 중 단계가 막 시작한 0.5초 뒤에서 시작한다.
 * 단계 전환 시각(DELIVERY_STAGE_AFTER_MS)에서 끌어와, 전환 시각이 바뀌어도 단계가 어긋나지 않는다.
 */
const LIVE_ELAPSED_MS = [
  0,
  DELIVERY_STAGE_AFTER_MS.packing + HALF_SECOND_MS,
  DELIVERY_STAGE_AFTER_MS.departed + HALF_SECOND_MS,
  DELIVERY_STAGE_AFTER_MS.shipping + HALF_SECOND_MS,
] as const;

function liveOrders(openedAt: number): VirtualOrder[] {
  return LIVE_ELAPSED_MS.map((elapsedMs, index) => ({
    ...MOCK_VIRTUAL_ORDERS[index % MOCK_VIRTUAL_ORDERS.length],
    id: `live-order-${index}`,
    orderNo: `20261111-00000${LIVE_ELAPSED_MS.length - index}`,
    createdAt: new Date(openedAt - elapsedMs).toISOString(),
  }));
}

/**
 * 가상 배송 장면 실시간 미리보기(ROC-293, 개발 서버 전용). 연 순간을 기준으로 단계가 다른 주문 4건을 만들고 시각을 고정하지 않아,
 * 실제 전환 시각(DELIVERY_STAGE_AFTER_MS, 3.5초 간격)대로 장면이 바뀌고 화면을 연 채 도착하는 모습(도착 장면)까지 볼 수 있다.
 * 새로 고치면 처음부터 다시 시작한다. 이미 도착한 주문의 숨김은 기본 상태(my-page)에서 본다.
 */
export function DeliveryLivePreview() {
  const [orders] = useState(() => liveOrders(Date.now()));
  return (
    <MyPage profile={{ nickname: '장보는곰', ageGroup: '20대', gender: '여' }} orders={orders} />
  );
}
