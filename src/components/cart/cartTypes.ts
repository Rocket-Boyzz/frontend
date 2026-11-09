import type { CheckoutItem } from '../checkout/checkoutTypes';

/*
 * 장바구니(SCR-008)가 받는 값. 브라우저 저장(localStorage)과 담기 이벤트(cart_add)는 src/cart(ROC-38)가 붙였다.
 * 장바구니 결제 요청(POST /virtual-orders, purchasePath cart)은 src/cart/useCartCheckout(ROC-40)이 보낸다.
 */

/**
 * 장바구니 상품 한 줄. 결제 모달(SCR-009)이 받는 CheckoutItem에 썸네일 주소만 더했다.
 * 그래서 장바구니 상품 목록을 그대로 CheckoutModal의 items로 넘길 수 있다.
 */
export interface CartItem extends CheckoutItem {
  /** 상품 대표 이미지. 비었거나 불러오지 못하면 이미지 자리 바탕만 보인다. */
  imageUrl: string;
}
