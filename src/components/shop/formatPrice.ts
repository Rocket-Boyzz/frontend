const PRICE_FORMATTER = new Intl.NumberFormat('ko-KR');

/**
 * 원 단위 정수 가격을 "4,900원"으로 표시한다. 반올림·할인 같은 계산은 하지 않는다.
 * 화면에 보이는 가격과 이벤트로 보내는 presentedPrice가 같아야 하기 때문이다(결정 D11).
 */
export function formatPrice(price: number): string {
  return `${PRICE_FORMATTER.format(price)}원`;
}
