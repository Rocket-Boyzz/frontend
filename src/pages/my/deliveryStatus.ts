/*
 * 가상 배송 상태(ROC-39). 근거는 공통 ADR-051(제안, Confluence "ADR 2026-11-05"). 배송은 화면에만 있는 가짜 상태다.
 * 서버 필드·API가 없고, 주문 시각(createdAt)과 현재 시각의 차이로 브라우저가 계산한다.
 * 기준 시간(1시간·24시간)과 미래 시각 처리는 ADR-051을 따르고, 아래 두 상수만 바꾸면 된다.
 * 서버 변경과 체험용 안내 문구는 두지 않는다.
 * SCR-012 도착 상품 반응 질문은 isDelivered로 같은 '배송 완료' 판정을 쓴다.
 */

const MS_PER_HOUR = 60 * 60 * 1000;

/** 주문 후 이 시간이 지나면 '배송 중'. */
export const SHIPPING_AFTER_MS = MS_PER_HOUR;
/** 주문 후 이 시간이 지나면 '배송 완료'. */
export const DELIVERED_AFTER_MS = 24 * MS_PER_HOUR;

export type DeliveryStatus = 'paid' | 'shipping' | 'delivered';

/** 단계 이름. Figma 주문 카드 오른쪽 위 배지 자리에 보인다. */
export const DELIVERY_STATUS_LABEL: Record<DeliveryStatus, string> = {
  paid: '결제 완료',
  shipping: '배송 중',
  delivered: '배송 완료',
};

/**
 * 주문 시각 기준 가상 배송 단계. now는 호출하는 쪽이 넘겨 테스트에서 고정할 수 있다.
 * ADR-051: 주문 시각이 미래이거나(기기 시계가 서버보다 느린 경우) 읽을 수 없으면 '결제 완료'로 본다.
 */
export function deliveryStatusOf(createdAt: string, now: number | Date): DeliveryStatus {
  const elapsedMs = new Date(now).getTime() - Date.parse(createdAt);
  // NaN이면 아래 비교가 모두 거짓이라 '결제 완료'가 된다.
  if (elapsedMs >= DELIVERED_AFTER_MS) return 'delivered';
  if (elapsedMs >= SHIPPING_AFTER_MS) return 'shipping';
  return 'paid';
}

/** 가상 배송이 끝났는지(주문 24시간 후). */
export function isDelivered(createdAt: string, now: number | Date): boolean {
  return deliveryStatusOf(createdAt, now) === 'delivered';
}
