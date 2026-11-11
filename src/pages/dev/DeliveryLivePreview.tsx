import { useState } from 'react';
import type { VirtualOrder } from '../../api/virtualOrders';
import { MyPage } from '../my/MyPage';
import { MOCK_VIRTUAL_ORDERS } from '../my/myOrderMocks';

/** 미리보기를 연 순간 주문 후 경과 초. 주문 완료·상품 담는 중·배송 출발·배송 중에서 시작한다. */
const LIVE_ELAPSED_SECONDS = [0, 6.5, 14.5, 24.5] as const;

const SECOND_MS = 1000;

function liveOrders(openedAt: number): VirtualOrder[] {
  return LIVE_ELAPSED_SECONDS.map((elapsed, index) => ({
    ...MOCK_VIRTUAL_ORDERS[index % MOCK_VIRTUAL_ORDERS.length],
    id: `live-order-${index}`,
    orderNo: `20261111-00000${LIVE_ELAPSED_SECONDS.length - index}`,
    createdAt: new Date(openedAt - elapsed * SECOND_MS).toISOString(),
  }));
}

/**
 * 가상 배송 장면 실시간 미리보기(ROC-293, 개발 서버 전용). 연 순간을 기준으로 단계가 다른 주문 4건을 만들고 시각을 고정하지 않아,
 * 실제 전환 시각(6·14·24·38초)대로 장면이 바뀌고 화면을 연 채 도착하는 모습(도착 장면)까지 볼 수 있다.
 * 새로 고치면 처음부터 다시 시작한다. 이미 도착한 주문의 숨김은 기본 상태(my-page)에서 본다.
 */
export function DeliveryLivePreview() {
  const [orders] = useState(() => liveOrders(Date.now()));
  return (
    <MyPage profile={{ nickname: '장보는곰', ageGroup: '20대', gender: '여' }} orders={orders} />
  );
}
