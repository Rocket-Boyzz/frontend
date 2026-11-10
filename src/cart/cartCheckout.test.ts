import { describe, expect, it } from 'vitest';
import { ApiError } from '../api/apiError';
import type { CheckoutItem } from '../components/checkout/checkoutTypes';
import {
  buildCartOrderRequest,
  orderRequestFingerprint,
  readUnlistedProductIds,
  splitUnlistedItems,
  unlistedProductsMessage,
} from './cartCheckout';

const A: CheckoutItem = {
  productId: 'aaaaaaaa-0000-4000-8000-000000000001',
  productName: 'A',
  price: 1000,
  quantity: 2,
};
const B: CheckoutItem = {
  productId: 'bbbbbbbb-0000-4000-8000-000000000002',
  productName: 'B',
  price: 2000,
  quantity: 1,
};

function notListed(details: Record<string, unknown> | undefined) {
  return new ApiError({ status: 400, code: 'PRODUCT_NOT_LISTED', message: '내려간 상품', details });
}

describe('buildCartOrderRequest (ROC-40)', () => {
  it('ROC-40: purchasePath cart, 상품 id·수량(장바구니 순서), payLabel만 담고 가격·이름은 보내지 않는다', () => {
    expect(buildCartOrderRequest([A, B], '새벽카드')).toEqual({
      purchasePath: 'cart',
      items: [
        { productId: A.productId, quantity: 2 },
        { productId: B.productId, quantity: 1 },
      ],
      payLabel: '새벽카드',
    });
  });
});

describe('orderRequestFingerprint (ROC-40)', () => {
  it('ROC-40: 같은 내용이면 같고, 수량·순서·결제 수단 이름 중 하나라도 다르면 다르다', () => {
    const base = orderRequestFingerprint(buildCartOrderRequest([A, B], '새벽카드'));

    expect(orderRequestFingerprint(buildCartOrderRequest([A, B], '새벽카드'))).toBe(base);
    expect(
      orderRequestFingerprint(buildCartOrderRequest([A, { ...B, quantity: 2 }], '새벽카드')),
    ).not.toBe(base);
    expect(orderRequestFingerprint(buildCartOrderRequest([B, A], '새벽카드'))).not.toBe(base);
    expect(orderRequestFingerprint(buildCartOrderRequest([A, B], '간편결제'))).not.toBe(base);
    expect(orderRequestFingerprint(buildCartOrderRequest([A], '새벽카드'))).not.toBe(base);
  });

  it('ROC-40: 가격이 달라도(서버가 가격을 정한다) 본문이 같으면 같다', () => {
    expect(orderRequestFingerprint(buildCartOrderRequest([{ ...A, price: 1 }], 'x'))).toBe(
      orderRequestFingerprint(buildCartOrderRequest([A], 'x')),
    );
  });
});

describe('readUnlistedProductIds (ROC-40)', () => {
  it('ROC-40: PRODUCT_NOT_LISTED의 details.productIds를 소문자로 읽는다', () => {
    const ids = readUnlistedProductIds(
      notListed({ productIds: ['AAAAAAAA-0000-4000-8000-000000000001', 'x'] }),
    );

    expect([...ids]).toEqual(['aaaaaaaa-0000-4000-8000-000000000001', 'x']);
  });

  it.each([
    ['details 없음', undefined],
    ['productIds 없음', {}],
    ['배열이 아님', { productIds: 'a' }],
  ])('ROC-40: %s이면 빈 집합이다', (_, details) => {
    expect(readUnlistedProductIds(notListed(details)).size).toBe(0);
  });

  it('ROC-40: 문자열이 아닌 값은 버린다', () => {
    expect([...readUnlistedProductIds(notListed({ productIds: [1, null, 'ok'] }))]).toEqual(['ok']);
  });

  it('ROC-40: 다른 오류 코드의 productIds는 읽지 않는다', () => {
    const other = new ApiError({
      status: 400,
      code: 'INVALID_INPUT',
      message: 'x',
      details: { productIds: ['a'] },
    });

    expect(readUnlistedProductIds(other).size).toBe(0);
  });
});

describe('splitUnlistedItems·unlistedProductsMessage (ROC-40)', () => {
  it('ROC-40: 판매 종료 상품과 남은 상품으로 나누고 순서를 지킨다(대소문자 무시)', () => {
    const { unlisted, remaining } = splitUnlistedItems(
      [A, B],
      new Set([A.productId.toLowerCase()]),
    );

    expect(unlisted).toEqual([A]);
    expect(remaining).toEqual([B]);
  });

  it('ROC-40: 남은 상품이 있으면 다시 결제하라고, 없으면 담을 상품을 안내한다', () => {
    expect(unlistedProductsMessage(2, 1)).toBe(
      '판매가 끝난 상품 2개를 장바구니에서 뺐어요. 남은 상품으로 다시 결제해 주세요.',
    );
    expect(unlistedProductsMessage(1, 0)).toBe(
      '판매가 끝난 상품 1개를 장바구니에서 뺐어요. 남은 상품이 없어요. 장보기에서 다른 상품을 담아 주세요.',
    );
  });
});
