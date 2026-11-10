import { useState } from 'react';
import { CartModal } from '../../components/cart/CartModal';
import type { CartItem } from '../../components/cart/cartTypes';

/**
 * 장바구니 미리보기. 수량 조절·빼기가 실제로 반영되게 미리보기 안에서만 목록을 들고 있는다
 * (빼기 뒤 포커스 이동을 키보드로 확인하려면 행이 빠져야 한다). 저장·이벤트는 하지 않는다(실제 장바구니는 src/cart의 CartProvider). 닫기는 아무 일도 하지 않는다.
 */
export function CartPreview({ initialItems }: { initialItems: readonly CartItem[] }) {
  const [items, setItems] = useState(initialItems);
  return (
    <CartModal
      open
      items={items}
      onClose={() => {}}
      onChangeQuantity={(productId, quantity) =>
        setItems((current) =>
          current.map((item) => (item.productId === productId ? { ...item, quantity } : item)),
        )
      }
      onRemove={(productId) =>
        setItems((current) => current.filter((item) => item.productId !== productId))
      }
    />
  );
}
