import { type ReactNode, useMemo, useState } from 'react';
import { useLocation } from 'react-router';
import { CartModal } from '../components/cart/CartModal';
import { CheckoutModal } from '../components/checkout/CheckoutModal';
import type { CheckoutItem } from '../components/checkout/checkoutTypes';
import { OrderCompleteModal } from '../components/checkout/OrderCompleteModal';
import { ExitPresence } from '../components/ui';
import { trackEvent } from '../events/trackEvent';
import type { CartProduct } from './cartItems';
import { CartContext, type CartControls } from './cartContext';
import { addProductToCart, removeProductFromCart, setCartItemQuantity } from './cartStore';
import { useCartItems } from './useCart';
import { useCartCheckout } from './useCartCheckout';

/**
 * 소비자 화면의 장바구니(ROC-38). 저장소 연결, 담기 이벤트, 장바구니 모달(SCR-008)을 한곳에 둔다.
 * 헤더 배지·상세의 담기와 모바일 장바구니 아이콘이 같은 장바구니와 모달을 쓰도록 소비자 레이아웃이 감싼다.
 *
 * 담기는 모달을 열지 않는다(ROC-258). 모달은 헤더의 장바구니 버튼·모바일 장바구니 아이콘(open)으로만 열린다.
 * 담았다는 알림은 담기를 누른 화면이 보인다(상세의 Toast).
 * 수량 변경·삭제에는 이벤트를 보내지 않는다.
 * 장바구니의 '가상 결제하기'는 결제 모달(SCR-009) → 주문 요청 → 주문 완료 모달(SCR-010)로 이어진다(ROC-40, useCartCheckout).
 * 결제 모달을 닫으면 장바구니 모달로 돌아간다(결제 모달은 연 화면으로 돌아간다는 규칙).
 */
export function CartProvider({ children }: { children: ReactNode }) {
  const items = useCartItems();
  const checkout = useCartCheckout();
  const [isOpen, setIsOpen] = useState(false);
  // 같은 레이아웃 안의 이동(장보기 ↔ 상세, 뒤로 가기)은 이 컴포넌트를 다시 만들지 않아 state가 남는다.
  // 모달은 연 화면에 속하므로 주소(location.key)가 바뀌면 닫는다. 렌더 중에 맞추면 닫힌 모달이 한 번도 그려지지 않는다.
  // 결제·완료 모달도 같다. 완료 화면의 '주문 내역 보기'로 이동하면 마이페이지 위에 남아 있지 않아야 한다. 요청 중인 결제는 응답을 기다린다.
  const { key: locationKey } = useLocation();
  const [openedLocationKey, setOpenedLocationKey] = useState(locationKey);
  if (openedLocationKey !== locationKey) {
    setOpenedLocationKey(locationKey);
    setIsOpen(false);
    checkout.dismiss();
  }

  function handleCheckout(checkoutItems: readonly CheckoutItem[]) {
    setIsOpen(false);
    checkout.open(checkoutItems);
  }

  function handleCloseCheckout() {
    // 처리 중에는 모달이 닫기 요청을 받지 않지만, 요청 중에 닫히지 않도록 한 번 더 막는다.
    if (checkout.isSubmitting) return;
    checkout.close();
    setIsOpen(true);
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
        onCheckout={handleCheckout}
      />
      <CheckoutModal
        open={checkout.items !== null}
        items={checkout.items ?? []}
        onClose={handleCloseCheckout}
        onSubmit={checkout.submit}
        isSubmitting={checkout.isSubmitting}
        submitError={checkout.error}
      />
      {/* 닫힐 때 퇴장 애니메이션이 끝나기 전까지 마지막 주문 내용을 그대로 그린다(ROC-277). */}
      <ExitPresence show={checkout.order !== null}>
        {checkout.order && (
          <OrderCompleteModal open order={checkout.order} onClose={checkout.finish} />
        )}
      </ExitPresence>
    </CartContext>
  );
}
