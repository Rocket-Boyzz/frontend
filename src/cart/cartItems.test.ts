import { describe, expect, it } from 'vitest';
import type { CartItem } from '../components/cart/cartTypes';
import {
  addCartItem,
  changeCartQuantity,
  MAX_CART_QUANTITY,
  removeCartItem,
  removeCartItems,
} from './cartItems';

const COLA = {
  id: 'p-cola',
  name: '제로 콜라',
  price: 1800,
  imageUrl: 'https://img.test/cola.png',
};
const GIMBAP = { id: 'p-gimbap', name: '참치김밥', price: 3200, imageUrl: '' };

function item(product: typeof COLA, quantity: number): CartItem {
  return {
    productId: product.id,
    productName: product.name,
    price: product.price,
    quantity,
    imageUrl: product.imageUrl,
  };
}

describe('addCartItem (ROC-38 담기)', () => {
  it('ROC-38: 새 상품은 담은 순서대로 끝에 한 행으로 더한다', () => {
    const first = addCartItem([], COLA, 2);
    const second = addCartItem(first.items, GIMBAP, 1);

    expect(second.items).toEqual([item(COLA, 2), item(GIMBAP, 1)]);
    expect(second.added).toBe(1);
  });

  it('ROC-38: 같은 상품을 다시 담으면 productId로 한 행에 수량을 더한다', () => {
    const result = addCartItem([item(COLA, 2), item(GIMBAP, 1)], COLA, 3);

    expect(result.items).toEqual([item(COLA, 5), item(GIMBAP, 1)]);
    expect(result.added).toBe(3);
  });

  it('ROC-38: 합친 수량이 99를 넘으면 99로 맞추고, 실제로 늘어난 수만 돌려준다', () => {
    const result = addCartItem([item(COLA, 97)], COLA, 5);

    expect(MAX_CART_QUANTITY).toBe(99);
    expect(result.items).toEqual([item(COLA, 99)]);
    expect(result.added).toBe(2);
  });

  it('ROC-38: 이미 99개면 늘지 않아 added는 0이다', () => {
    const items = [item(COLA, 99)];
    const result = addCartItem(items, COLA, 1);

    expect(result.items).toEqual([item(COLA, 99)]);
    expect(result.added).toBe(0);
  });

  it('ROC-38: 새 상품도 한 번에 99를 넘게 담을 수 없다', () => {
    const result = addCartItem([], COLA, 150);

    expect(result.items).toEqual([item(COLA, 99)]);
    expect(result.added).toBe(99);
  });

  it('ROC-38: 다시 담을 때 이름·가격·이미지는 지금 보여 준 값으로 바꾸고 위치는 그대로 둔다', () => {
    const result = addCartItem([item(COLA, 1), item(GIMBAP, 1)], { ...COLA, price: 2000 }, 1);

    expect(result.items[0]).toEqual({ ...item(COLA, 2), price: 2000 });
    expect(result.items[1]).toEqual(item(GIMBAP, 1));
  });

  it.each([0, -1, 1.5, Number.NaN])('ROC-38: 수량 %s는 담지 않는다', (quantity) => {
    const items = [item(COLA, 1)];
    const result = addCartItem(items, GIMBAP, quantity);

    expect(result.items).toBe(items);
    expect(result.added).toBe(0);
  });
});

describe('changeCartQuantity·removeCartItem (ROC-38 수량 변경·삭제)', () => {
  it('ROC-38: 수량을 바꾸면 그 행만 바뀐다', () => {
    const result = changeCartQuantity([item(COLA, 2), item(GIMBAP, 1)], COLA.id, 7);

    expect(result).toEqual([item(COLA, 7), item(GIMBAP, 1)]);
  });

  it('ROC-38: 0 이하로 바꾸면 항목을 뺀다', () => {
    expect(changeCartQuantity([item(COLA, 1), item(GIMBAP, 1)], COLA.id, 0)).toEqual([
      item(GIMBAP, 1),
    ]);
  });

  it('ROC-38: 99를 넘는 수량은 99로 맞춘다', () => {
    expect(changeCartQuantity([item(COLA, 98)], COLA.id, 120)).toEqual([item(COLA, 99)]);
  });

  it('ROC-38: 없는 상품이나 숫자가 아닌 수량은 목록을 그대로 둔다', () => {
    const items = [item(COLA, 2)];

    expect(changeCartQuantity(items, 'missing', 3)).toBe(items);
    expect(changeCartQuantity(items, COLA.id, Number.NaN)).toBe(items);
    expect(changeCartQuantity(items, COLA.id, 2.5)).toBe(items);
  });

  it('ROC-38: removeCartItem은 그 상품 행을 지운다', () => {
    expect(removeCartItem([item(COLA, 2), item(GIMBAP, 1)], GIMBAP.id)).toEqual([item(COLA, 2)]);
  });
});

describe('removeCartItems (ROC-40 주문한 상품 빼기)', () => {
  it('ROC-40: 주어진 상품 id의 행만 빼고 나머지 순서는 그대로 둔다', () => {
    const items = [item(COLA, 2), item(GIMBAP, 1), item({ ...COLA, id: 'p-ramen' }, 3)];

    expect(removeCartItems(items, ['p-ramen', 'p-cola']).map((row) => row.productId)).toEqual([
      'p-gimbap',
    ]);
  });

  it('ROC-40: 장바구니에 없는 id뿐이면 같은 목록 객체를 돌려준다', () => {
    const items = [item(COLA, 2)];

    expect(removeCartItems(items, ['p-none'])).toBe(items);
    expect(removeCartItems(items, [])).toBe(items);
  });
});
