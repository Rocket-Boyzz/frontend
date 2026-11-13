import { createContext } from 'react';
import type { CartItem } from '../components/cart/cartTypes';
import type { CartProduct } from './cartItems';

export interface CartControls {
  /** 담은 상품(담은 순서). */
  items: readonly CartItem[];
  /** 헤더 배지에 보일 담은 상품 종류 수(행 수). */
  count: number;
  /** 장바구니 모달을 연다. */
  open: () => void;
  /**
   * 상품을 담는다. 장바구니 모달은 열지 않는다(ROC-258). 담았다는 알림은 부른 화면이 보인다.
   * 장바구니 수량이 실제로 늘었을 때만 cart_add 이벤트를 1건 보낸다. 이미 99개라 늘지 않으면 보내지 않는다.
   */
  addProduct: (product: CartProduct, quantity: number) => void;
}

/** 장바구니를 쓰지 않는 화면(기업·운영자 레이아웃)의 기본값. 아무것도 하지 않는다. */
export const NO_CART: CartControls = {
  items: [],
  count: 0,
  open: () => {},
  addProduct: () => {},
};

export const CartContext = createContext<CartControls>(NO_CART);
