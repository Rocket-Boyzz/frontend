/*
 * 가상 배송 단계(ROC-39, 공통 ADR-051 결정 2·3). 배송은 화면에만 있는 가짜 상태다.
 * 서버 필드·API가 없고, 주문 시각(createdAt)과 현재 시각의 차이로 브라우저가 계산한다.
 * 단계 전환 시각은 ROC-293 사용자 결정으로 3.5초 간격(3.5·7·10.5·14초)으로 줄였다(공통 ADR-069(Confluence, 제안)에 반영했다). 바꿀 때는 아래 상수 한 곳만 고친다.
 * 지도 트럭 위치·남은 시간(deliveryScene/deliveryRoute.ts), 갱신 타이머(useDeliveryNow.ts), 개발 미리보기는 이 상수에서 값을 끌어온다.
 * SCR-012 도착 상품 반응 질문은 isDelivered로 같은 '도착' 판정을 쓴다(ADR-051 결정 6).
 */

const SECOND_MS = 1000;

export type DeliveryStage = 'ordered' | 'packing' | 'departed' | 'shipping' | 'arrived';

/** 단계가 시작되는 주문 후 경과 시간(ms). 'ordered'는 주문 직후부터라 없다. */
export const DELIVERY_STAGE_AFTER_MS = {
  packing: 3.5 * SECOND_MS,
  departed: 7 * SECOND_MS,
  shipping: 10.5 * SECOND_MS,
  arrived: 14 * SECOND_MS,
} as const;

export interface DeliveryStageInfo {
  stage: DeliveryStage;
  /** 하늘 배너 제목이자 진행 막대 칸 이름. */
  label: string;
  /** 하늘 배너 설명. */
  message: string;
}

/** 진행 순서대로 5단계. 문구는 ADR-051 결정 2(4판, 사용자 결정으로 바뀐 문구)이고 Figma Delivery Progress(450:242)와 같다. 문구는 이 상수 한 곳에만 둔다. */
export const DELIVERY_STAGES: readonly DeliveryStageInfo[] = [
  {
    stage: 'ordered',
    label: '주문 완료',
    message: '주문이 완료됐어요. 곧 상품을 담기 시작해요.',
  },
  { stage: 'packing', label: '상품 담는 중', message: '주문하신 상품을 담고 있어요.' },
  {
    stage: 'departed',
    label: '배송 출발',
    message: '상품을 싣고 배송이 출발했어요.',
  },
  { stage: 'shipping', label: '배송 중', message: '배송 기사님이 근처에 있어요. 곧 도착해요.' },
  { stage: 'arrived', label: '도착', message: '문 앞에 도착했어요. 실제로 나간 돈은 0원이에요.' },
];

/**
 * 주문 시각 기준 가상 배송 단계. now는 호출하는 쪽이 넘겨 테스트에서 고정할 수 있다.
 * 주문 시각이 미래이거나(기기 시계가 서버보다 느린 경우) 읽을 수 없으면 '주문 완료'로 본다(ADR-051).
 */
export function deliveryStageOf(createdAt: string, now: number | Date): DeliveryStage {
  const elapsedMs = new Date(now).getTime() - Date.parse(createdAt);
  // NaN이면 아래 비교가 모두 거짓이라 '주문 완료'가 된다.
  if (elapsedMs >= DELIVERY_STAGE_AFTER_MS.arrived) return 'arrived';
  if (elapsedMs >= DELIVERY_STAGE_AFTER_MS.shipping) return 'shipping';
  if (elapsedMs >= DELIVERY_STAGE_AFTER_MS.departed) return 'departed';
  if (elapsedMs >= DELIVERY_STAGE_AFTER_MS.packing) return 'packing';
  return 'ordered';
}

/** 가상 배송이 끝났는지(도착 단계). */
export function isDelivered(createdAt: string, now: number | Date): boolean {
  return deliveryStageOf(createdAt, now) === 'arrived';
}

/**
 * 가상 배송이 도착하는 시각 = 주문 시각 + 도착 단계 시작 시간(14초, 공통 ADR-069 결정 3·ADR-071 결정 4).
 * 주문 시각을 읽을 수 없으면 null이다. 표시 형식(날짜만·시각 포함)은 화면이 정한다.
 */
export function deliveredAtOf(createdAt: string): Date | null {
  const createdMs = Date.parse(createdAt);
  if (Number.isNaN(createdMs)) return null;
  return new Date(createdMs + DELIVERY_STAGE_AFTER_MS.arrived);
}
