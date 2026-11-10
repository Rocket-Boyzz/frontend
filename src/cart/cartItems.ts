import type { CartItem } from '../components/cart/cartTypes';
import { QTY_STEPPER_MAX } from '../components/ui';

/** 한 상품의 수량 상한. 가상 주문 API 범위와 같다(ADR 2026-10-30-quantity-limit-99). */
export const MAX_CART_QUANTITY = QTY_STEPPER_MAX;

/** 담는 순간 상세 화면에 보인 상품 값. 장바구니 행에는 이 값을 그대로 저장한다(내려간 상품·가격 변경은 따라가지 않는다). */
export interface CartProduct {
  id: string;
  name: string;
  price: number;
  imageUrl: string;
}

export interface AddCartItemResult {
  items: readonly CartItem[];
  /** 이번 담기로 실제로 늘어난 수량. 이미 99개라서 늘지 않았으면 0(이때 cart_add도 보내지 않는다). */
  added: number;
}

function isWholeNumber(value: number): boolean {
  return Number.isInteger(value);
}

/**
 * 상품을 담는다. 같은 상품(productId)은 한 행으로 합치고 합친 수량이 99를 넘으면 99로 맞춘다.
 * 이미 있는 행은 위치를 지키고, 이름·가격·이미지는 방금 상세에서 본 값으로 고친다.
 */
export function addCartItem(
  items: readonly CartItem[],
  product: CartProduct,
  quantity: number,
): AddCartItemResult {
  if (!isWholeNumber(quantity) || quantity < 1) return { items, added: 0 };

  const existing = items.find((item) => item.productId === product.id);
  const previousQuantity = existing?.quantity ?? 0;
  const nextQuantity = Math.min(previousQuantity + quantity, MAX_CART_QUANTITY);
  const next: CartItem = {
    productId: product.id,
    productName: product.name,
    price: product.price,
    quantity: nextQuantity,
    imageUrl: product.imageUrl,
  };

  return {
    items: existing
      ? items.map((item) => (item.productId === product.id ? next : item))
      : [...items, next],
    added: nextQuantity - previousQuantity,
  };
}

/** 수량을 바꾼다. 0 이하면 항목을 빼고, 99를 넘으면 99로 맞춘다. 없는 상품이나 정수가 아닌 수량은 그대로 둔다. */
export function changeCartQuantity(
  items: readonly CartItem[],
  productId: string,
  quantity: number,
): readonly CartItem[] {
  if (!isWholeNumber(quantity) || !items.some((item) => item.productId === productId)) {
    return items;
  }
  if (quantity <= 0) return removeCartItem(items, productId);
  const clamped = Math.min(quantity, MAX_CART_QUANTITY);
  return items.map((item) =>
    item.productId === productId ? { ...item, quantity: clamped } : item,
  );
}

export function removeCartItem(items: readonly CartItem[], productId: string): readonly CartItem[] {
  return items.filter((item) => item.productId !== productId);
}

/** 주문한 상품처럼 여러 상품의 행을 한꺼번에 뺀다. 뺄 행이 없으면 같은 목록 객체를 돌려준다. */
export function removeCartItems(
  items: readonly CartItem[],
  productIds: readonly string[],
): readonly CartItem[] {
  if (productIds.length === 0) return items;
  const ids = new Set(productIds);
  const next = items.filter((item) => !ids.has(item.productId));
  return next.length === items.length ? items : next;
}
