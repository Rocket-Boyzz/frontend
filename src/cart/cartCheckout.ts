import type { ApiError } from '../api/apiError';
import { PRODUCT_NOT_LISTED_CODE, type VirtualOrderRequest } from '../api/virtualOrders';
import type { CheckoutItem } from '../components/checkout/checkoutTypes';

/*
 * 장바구니 가상 결제(ROC-40)의 순수 규칙. 요청 본문 만들기, 같은 요청인지 가르는 값, 판매 종료 상품 가르기, 안내 문구.
 */

/** 장바구니 상품 전체를 주문 한 건으로 보낸다. 가격·합계는 서버가 진열 가격으로 계산하므로 보내지 않는다. */
export function buildCartOrderRequest(
  items: readonly CheckoutItem[],
  payLabel: string,
): VirtualOrderRequest {
  return {
    purchasePath: 'cart',
    items: items.map(({ productId, quantity }) => ({ productId, quantity })),
    payLabel,
  };
}

/**
 * 서버가 "같은 요청"으로 보는 내용과 같은 값. 같은 Idempotency-Key에 다른 본문을 보내면 409 CONFLICT라서,
 * 결과를 모른 시도의 키를 다시 쓸 수 있는지 이 값이 같은지로 정한다.
 * 서버 해시는 purchasePath·items(순서 포함)·payLabel을 쓰므로(backend VirtualOrderRequestHash) 셋 다 넣는다.
 * 상품 id는 서버가 소문자로 맞춰 본다. 장바구니 id는 서버가 준 소문자 uuid라 그대로 쓴다.
 */
export function orderRequestFingerprint(request: VirtualOrderRequest): string {
  return JSON.stringify([
    request.purchasePath,
    request.items.map(({ productId, quantity }) => [productId, quantity]),
    request.payLabel,
  ]);
}

/** PRODUCT_NOT_LISTED 오류의 details.productIds를 소문자로 읽는다. 그 오류가 아니거나 모양이 다르면 빈 집합. */
export function readUnlistedProductIds(error: ApiError): ReadonlySet<string> {
  if (error.code !== PRODUCT_NOT_LISTED_CODE) return new Set();
  const ids = error.details?.productIds;
  if (!Array.isArray(ids)) return new Set();
  return new Set(
    ids.filter((id): id is string => typeof id === 'string').map((id) => id.toLowerCase()),
  );
}

/** 결제 중이던 상품을 판매 종료 상품과 남은 상품으로 나눈다. 순서는 그대로다. 아이디는 대소문자를 무시한다. */
export function splitUnlistedItems<T extends CheckoutItem>(
  items: readonly T[],
  unlistedIds: ReadonlySet<string>,
): { unlisted: T[]; remaining: T[] } {
  const unlisted: T[] = [];
  const remaining: T[] = [];
  for (const item of items) {
    (unlistedIds.has(item.productId.toLowerCase()) ? unlisted : remaining).push(item);
  }
  return { unlisted, remaining };
}

/** 남은 상품이 없는데 결제를 누른 경우의 안내(주문 요청을 보내지 않는다). */
export const NO_ITEMS_TO_CHECKOUT_MESSAGE =
  '결제할 상품이 없어요. 장보기에서 다른 상품을 담아 주세요.';

/** 판매가 끝난 상품을 장바구니에서 뺀 뒤의 안내. 결제 모달의 기존 오류 안내 자리에 보인다. */
export function unlistedProductsMessage(removedCount: number, remainingCount: number): string {
  const removed = `판매가 끝난 상품 ${removedCount}개를 장바구니에서 뺐어요.`;
  if (remainingCount === 0) {
    return `${removed} 남은 상품이 없어요. 장보기에서 다른 상품을 담아 주세요.`;
  }
  return `${removed} 남은 상품으로 다시 결제해 주세요.`;
}
