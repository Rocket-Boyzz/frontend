import type { VirtualOrderItem } from '../../api/virtualOrders';
import { formatPrice } from '../../components/shop/formatPrice';
import { formatReviewDateTime } from '../admin/reviewFormat';

/*
 * 주문 내역(SCR-011) 표시 규칙. 날짜는 Asia/Seoul 기준(api-convention).
 */

/** 연도 부분 "2026."의 길이. formatReviewDateTime이 "YYYY.MM.DD HH:mm"을 돌려주는 것을 이용해 나눈다. */
const YEAR_PART_LENGTH = 5;

export interface OrderTime {
  /** "2026." 모바일(Figma 108:1396 "10.28 14:22")에서는 보이지 않는다. */
  year: string;
  /** "10.28 14:22" */
  rest: string;
}

/**
 * 주문 시각(createdAt, UTC)을 한국 시각으로 바꿔 연도와 나머지로 나눈다. Figma 데스크톱 "2026.10.28 14:22", 모바일 "10.28 14:22".
 * 날짜 변환은 진열 심사 화면의 formatReviewDateTime을 그대로 쓴다. 읽을 수 없는 값은 원문을 보여 준다.
 */
export function formatOrderTime(createdAt: string): OrderTime {
  if (Number.isNaN(Date.parse(createdAt))) return { year: '', rest: createdAt };
  const text = formatReviewDateTime(createdAt);
  return { year: text.slice(0, YEAR_PART_LENGTH), rest: text.slice(YEAR_PART_LENGTH) };
}

/**
 * 도착 날짜. 주문 날짜 그대로다(공통 ADR-071 결정 4: 가상 배송은 14초 만에 끝나 사실상 주문한 날이라 주문 날짜로 고정).
 * 한국 시각(Asia/Seoul) 날짜를 머리 줄과 같은 규칙으로 연도와 월.일로 나눈다. 시안은 데스크톱 "2026.10.28 도착", 모바일 "10.28 도착"이다.
 * year는 모바일에서 보이지 않고, rest는 "10.28"이다. 시각은 보이지 않는다. dateTime은 time 요소용 날짜("2026-10-28").
 * 한국 시간 자정 직전(23:59:55)에 주문해도 주문한 날 그대로다. 주문 시각을 읽을 수 없으면 null이다.
 */
export function formatArrivalDate(createdAt: string): (OrderTime & { dateTime: string }) | null {
  if (Number.isNaN(Date.parse(createdAt))) return null;
  const { year, rest } = formatOrderTime(createdAt);
  const monthDay = rest.split(' ')[0];
  return {
    year,
    rest: monthDay,
    dateTime: `${year.replace('.', '')}-${monthDay.replace('.', '-')}`,
  };
}

/** 상품 줄의 "개당 가격 × 수량"(시안 Order Item Row, 예: "1,500원 × 2개"). 개당 가격은 주문 당시 제시 가격이다. */
export function formatOrderItemUnit(item: VirtualOrderItem): string {
  return `${formatPrice(item.presentedPrice)} × ${item.quantity}개`;
}

/**
 * 품목 한 줄 "상품명 × 수량 · 금액". 금액은 소계(단가 × 수량)다.
 * 응답에는 소계가 없다. Figma 예시에서 품목 금액의 합이 주문 합계와 같아(3,000 + 1,700 + 3,900 = 8,600) 소계로 판단했다.
 */
export function formatOrderItemLine(item: VirtualOrderItem): string {
  return `${item.productName} × ${item.quantity} · ${formatPrice(item.presentedPrice * item.quantity)}`;
}
