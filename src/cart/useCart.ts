import { use, useSyncExternalStore } from 'react';
import type { CartItem } from '../components/cart/cartTypes';
import { CartContext, type CartControls } from './cartContext';
import { getCartItems, subscribeCart } from './cartStore';

/** 지금 로그인한 소비자의 장바구니 행. 저장소가 바뀌면(담기·다른 탭·계정 전환) 다시 그린다. */
export function useCartItems(): readonly CartItem[] {
  return useSyncExternalStore(subscribeCart, getCartItems);
}

/** 소비자 레이아웃의 장바구니(CartProvider). 그 밖의 화면에서는 아무것도 하지 않는 기본값이다. */
export function useCart(): CartControls {
  return use(CartContext);
}
