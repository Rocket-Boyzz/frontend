import { type ReactNode, useMemo, useState } from 'react';
import { useLocation } from 'react-router';
import { CartModal } from '../components/cart/CartModal';
import { trackEvent } from '../events/trackEvent';
import type { CartProduct } from './cartItems';
import { CartContext, type CartControls } from './cartContext';
import { addProductToCart, removeProductFromCart, setCartItemQuantity } from './cartStore';
import { useCartItems } from './useCart';

/**
 * 소비자 화면의 장바구니(ROC-38). 저장소 연결, 담기 이벤트, 장바구니 모달(SCR-008)을 한곳에 둔다.
 * 헤더 배지·상세의 담기와 모바일 장바구니 아이콘이 같은 장바구니와 모달을 쓰도록 소비자 레이아웃이 감싼다.
 *
 * 수량 변경·삭제에는 이벤트를 보내지 않는다. 결제 연결(POST /virtual-orders)과 구매 뒤 비우기는 ROC-40이 붙인다.
 */
export function CartProvider({ children }: { children: ReactNode }) {
  const items = useCartItems();
  const [isOpen, setIsOpen] = useState(false);
  // 같은 레이아웃 안의 이동(장보기 ↔ 상세, 뒤로 가기)은 이 컴포넌트를 다시 만들지 않아 state가 남는다.
  // 모달은 연 화면에 속하므로 주소(location.key)가 바뀌면 닫는다. 렌더 중에 맞추면 닫힌 모달이 한 번도 그려지지 않는다.
  const { key: locationKey } = useLocation();
  const [openedLocationKey, setOpenedLocationKey] = useState(locationKey);
  if (openedLocationKey !== locationKey) {
    setOpenedLocationKey(locationKey);
    setIsOpen(false);
  }

  const controls = useMemo<CartControls>(
    () => ({
      items,
      count: items.length,
      open: () => setIsOpen(true),
      addProduct(product: CartProduct, quantity: number) {
        const added = addProductToCart(product, quantity);
        // 이벤트는 장바구니 수량이 실제로 늘었을 때만 1건이다. 3개를 한 번에 담아도 1건이고, presentedPrice는 상세에 보인 가격이다.
        if (added > 0) trackEvent('cart_add', product.id, product.price);
        setIsOpen(true);
      },
    }),
    [items],
  );

  return (
    <CartContext value={controls}>
      {children}
      <CartModal
        open={isOpen}
        items={items}
        onClose={() => setIsOpen(false)}
        onChangeQuantity={setCartItemQuantity}
        onRemove={removeProductFromCart}
      />
    </CartContext>
  );
}
