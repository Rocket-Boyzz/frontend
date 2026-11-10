import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearSession, signIn } from '../auth/session';
import { makeAccessToken } from '../test/accessTokens';
import {
  addProductToCart,
  CART_KEY_PREFIX,
  getCartItems,
  getCartOwnerId,
  removeProductFromCart,
  removeProductsFromCart,
  resetCartStoreForTest,
  setCartItemQuantity,
  subscribeCart,
} from './cartStore';

const COLA = { id: 'p-cola', name: '제로 콜라', price: 1800, imageUrl: '' };
const GIMBAP = { id: 'p-gimbap', name: '참치김밥', price: 3200, imageUrl: '' };

function signInConsumer(id: string) {
  signIn({
    role: 'consumer',
    accessToken: makeAccessToken({ role: 'consumer', sub: id }),
    profileComplete: true,
    consumer: { id, nickname: id, ageGroup: '20s', gender: 'female' },
  });
}

afterEach(() => {
  clearSession();
  resetCartStoreForTest();
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe('cartStore (ROC-38 로컬 장바구니)', () => {
  it('ROC-38: 로그인하지 않았으면 비어 있고 담아도 저장하지 않는다', () => {
    expect(addProductToCart(COLA, 1)).toBe(0);

    expect(getCartItems()).toEqual([]);
    expect(window.localStorage.length).toBe(0);
  });

  it('ROC-38: 담은 내용을 소비자 계정별 키(rocket.cart.v1:<consumerId>)에 저장한다', () => {
    signInConsumer('c-1');

    expect(addProductToCart(COLA, 2)).toBe(2);

    expect(CART_KEY_PREFIX).toBe('rocket.cart.v1:');
    expect(JSON.parse(window.localStorage.getItem('rocket.cart.v1:c-1') ?? 'null')).toEqual([
      { productId: 'p-cola', productName: '제로 콜라', price: 1800, quantity: 2, imageUrl: '' },
    ]);
  });

  it('ROC-38: 새로고침(메모리 초기화)해도 로그인 복원 뒤 장바구니가 남아 있다', () => {
    signInConsumer('c-1');
    addProductToCart(COLA, 2);
    addProductToCart(GIMBAP, 1);

    clearSession();
    resetCartStoreForTest();
    expect(getCartItems()).toEqual([]);
    signInConsumer('c-1');

    expect(getCartItems().map((item) => [item.productId, item.quantity])).toEqual([
      ['p-cola', 2],
      ['p-gimbap', 1],
    ]);
  });

  it('ROC-38: 다른 계정이 로그인하면 이전 계정의 장바구니가 보이지 않고, 같은 계정이 다시 로그인하면 복원된다', () => {
    signInConsumer('c-1');
    addProductToCart(COLA, 2);

    clearSession({ role: 'consumer', reason: 'logout' });
    signInConsumer('c-2');
    expect(getCartItems()).toEqual([]);
    addProductToCart(GIMBAP, 1);

    clearSession({ role: 'consumer', reason: 'logout' });
    signInConsumer('c-1');
    expect(getCartItems().map((item) => item.productId)).toEqual(['p-cola']);
    expect(window.localStorage.getItem('rocket.cart.v1:c-2')).not.toBeNull();
  });

  it('ROC-38: 로그아웃해도 저장된 장바구니는 지우지 않는다', () => {
    signInConsumer('c-1');
    addProductToCart(COLA, 2);

    clearSession({ role: 'consumer', reason: 'logout' });

    expect(getCartItems()).toEqual([]);
    expect(window.localStorage.getItem('rocket.cart.v1:c-1')).not.toBeNull();
  });

  it('ROC-38: 같은 상품을 다시 담으면 한 행으로 합치고, 99를 넘으면 99로 맞추며 늘어난 수를 돌려준다', () => {
    signInConsumer('c-1');
    addProductToCart(COLA, 90);

    expect(addProductToCart(COLA, 20)).toBe(9);
    expect(addProductToCart(COLA, 1)).toBe(0);

    expect(getCartItems()).toHaveLength(1);
    expect(getCartItems()[0].quantity).toBe(99);
  });

  it('ROC-38: 수량 변경과 삭제를 저장한다. 수량 0은 삭제다', () => {
    signInConsumer('c-1');
    addProductToCart(COLA, 2);
    addProductToCart(GIMBAP, 1);

    setCartItemQuantity('p-cola', 5);
    expect(getCartItems()[0].quantity).toBe(5);
    setCartItemQuantity('p-gimbap', 0);
    expect(getCartItems().map((item) => item.productId)).toEqual(['p-cola']);
    removeProductFromCart('p-cola');

    expect(getCartItems()).toEqual([]);
    expect(JSON.parse(window.localStorage.getItem('rocket.cart.v1:c-1') ?? 'null')).toEqual([]);
  });

  it('ROC-38: 값이 바뀌지 않는 동안 같은 목록 객체를 돌려준다(useSyncExternalStore 요건)', () => {
    signInConsumer('c-1');
    addProductToCart(COLA, 1);

    expect(getCartItems()).toBe(getCartItems());
  });

  it('ROC-38: 저장된 값이 깨졌으면 빈 장바구니로 다루고 화면을 멈추지 않는다', () => {
    window.localStorage.setItem('rocket.cart.v1:c-1', '{깨진 JSON');
    signInConsumer('c-1');

    expect(getCartItems()).toEqual([]);
    expect(addProductToCart(COLA, 1)).toBe(1);
    expect(getCartItems()).toHaveLength(1);
  });

  it('ROC-38: 모양이 틀린 행과 같은 상품의 중복 행은 버리고 올바른 행만 쓴다', () => {
    const valid = {
      productId: 'p-cola',
      productName: '콜라',
      price: 1800,
      quantity: 2,
      imageUrl: '',
    };
    window.localStorage.setItem(
      'rocket.cart.v1:c-1',
      JSON.stringify([
        valid,
        { ...valid, quantity: 5 },
        { ...valid, productId: 'p-x', quantity: 0 },
        { ...valid, productId: 'p-y', quantity: 100 },
        { ...valid, productId: 'p-z', price: -1 },
        { ...valid, productId: 'p-w', quantity: 1.5 },
        { productId: 'p-v' },
        'text',
        null,
      ]),
    );
    signInConsumer('c-1');

    expect(getCartItems()).toEqual([valid]);
  });

  it('ROC-38: 저장된 값이 배열이 아니면 빈 장바구니다', () => {
    window.localStorage.setItem('rocket.cart.v1:c-1', '{"items":[]}');
    signInConsumer('c-1');

    expect(getCartItems()).toEqual([]);
  });

  it('ROC-38: localStorage 접근이 막혀도 예외 없이 이번 방문 동안은 메모리로 동작한다', () => {
    signInConsumer('c-1');
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError');
    });
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    expect(addProductToCart(COLA, 2)).toBe(2);
    expect(addProductToCart(COLA, 1)).toBe(1);

    expect(getCartItems()[0].quantity).toBe(3);
  });

  it('ROC-38: 읽기는 되고 저장만 실패해도(용량 초과) 앞서 담은 상품이 사라지지 않는다', () => {
    signInConsumer('c-1');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError');
    });
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    addProductToCart(COLA, 2);
    addProductToCart(GIMBAP, 1);
    setCartItemQuantity('p-cola', 4);

    expect(getCartItems().map((item) => [item.productId, item.quantity])).toEqual([
      ['p-cola', 4],
      ['p-gimbap', 1],
    ]);
  });

  it('ROC-38: 저장이 실패한 뒤 저장소가 다시 되면 메모리 장바구니를 저장하고 이어 간다', () => {
    signInConsumer('c-1');
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
      throw new DOMException('quota', 'QuotaExceededError');
    });
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    addProductToCart(COLA, 2);
    addProductToCart(GIMBAP, 1);

    expect(setItem).toHaveBeenCalledTimes(2);
    expect(
      (JSON.parse(window.localStorage.getItem('rocket.cart.v1:c-1') ?? '[]') as unknown[]).length,
    ).toBe(2);
  });

  it('ROC-38: 구독자에게 담기·수량 변경·계정 전환을 알린다', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeCart(listener);

    signInConsumer('c-1');
    expect(listener).toHaveBeenCalled();
    listener.mockClear();

    addProductToCart(COLA, 1);
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    addProductToCart(COLA, 1);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('ROC-38: 다른 탭이 같은 계정의 장바구니를 바꾸면(storage 이벤트) 따라간다', () => {
    signInConsumer('c-1');
    addProductToCart(COLA, 1);
    const listener = vi.fn();
    const unsubscribe = subscribeCart(listener);

    const key = 'rocket.cart.v1:c-1';
    const written = [
      { productId: 'p-gimbap', productName: '김밥', price: 3200, quantity: 4, imageUrl: '' },
    ];
    window.localStorage.setItem(key, JSON.stringify(written));
    window.dispatchEvent(new StorageEvent('storage', { key }));

    expect(listener).toHaveBeenCalled();
    expect(getCartItems()).toEqual(written);
    unsubscribe();
  });
});

describe('removeProductsFromCart (ROC-40 주문한 상품만 빼기)', () => {
  it('ROC-40: 주문한 상품만 빼고 남은 상품은 그대로 저장한다', () => {
    signInConsumer('c-1');
    addProductToCart(COLA, 2);
    addProductToCart(GIMBAP, 1);

    removeProductsFromCart(['p-cola']);

    expect(getCartItems().map((item) => item.productId)).toEqual(['p-gimbap']);
    expect(JSON.parse(window.localStorage.getItem('rocket.cart.v1:c-1') ?? 'null')).toHaveLength(1);
  });

  it('ROC-40: 다른 탭이 방금 담은 상품은 지우지 않는다(쓰기 직전에 저장 값을 다시 읽는다)', () => {
    signInConsumer('c-1');
    addProductToCart(COLA, 2);
    window.localStorage.setItem(
      'rocket.cart.v1:c-1',
      JSON.stringify([
        { productId: 'p-cola', productName: '제로 콜라', price: 1800, quantity: 2, imageUrl: '' },
        { productId: 'p-gimbap', productName: '참치김밥', price: 3200, quantity: 1, imageUrl: '' },
      ]),
    );

    removeProductsFromCart(['p-cola']);

    expect(getCartItems().map((item) => item.productId)).toEqual(['p-gimbap']);
  });

  it('ROC-40: 저장에 실패해도 메모리 장바구니에서는 빠지고 화면은 멈추지 않는다', () => {
    signInConsumer('c-1');
    addProductToCart(COLA, 2);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError');
    });

    removeProductsFromCart(['p-cola']);

    expect(getCartItems()).toEqual([]);
  });

  it('ROC-40: 로그인하지 않았으면 아무것도 하지 않는다', () => {
    expect(() => removeProductsFromCart(['p-cola'])).not.toThrow();
    expect(window.localStorage.length).toBe(0);
  });
});

describe('다른 계정 장바구니에서 빼기 (ROC-40 리뷰 반영)', () => {
  it('ROC-40: getCartOwnerId는 로그인한 소비자의 id, 아니면 null이다', () => {
    expect(getCartOwnerId()).toBeNull();
    signInConsumer('c-1');
    expect(getCartOwnerId()).toBe('c-1');
  });

  it('ROC-40: 주인을 지정하면 그 계정 저장소에서만 빼고 지금 계정의 장바구니는 건드리지 않는다', () => {
    signInConsumer('c-1');
    addProductToCart(COLA, 2);
    clearSession({ role: 'consumer', reason: 'logout' });
    signInConsumer('c-2');
    addProductToCart(COLA, 1);
    addProductToCart(GIMBAP, 1);

    removeProductsFromCart(['p-cola'], 'c-1');

    expect(getCartItems().map((item) => item.productId)).toEqual(['p-cola', 'p-gimbap']);
    expect(JSON.parse(window.localStorage.getItem('rocket.cart.v1:c-1') ?? 'null')).toEqual([]);
    expect(JSON.parse(window.localStorage.getItem('rocket.cart.v1:c-2') ?? 'null')).toHaveLength(2);
  });

  it('ROC-40: 로그아웃한 뒤에도 지정한 계정 저장소에서 뺀다', () => {
    signInConsumer('c-1');
    addProductToCart(COLA, 2);
    addProductToCart(GIMBAP, 1);
    clearSession({ role: 'consumer', reason: 'logout' });

    removeProductsFromCart(['p-cola'], 'c-1');

    const stored = JSON.parse(window.localStorage.getItem('rocket.cart.v1:c-1') ?? 'null');
    expect(stored.map((row: { productId: string }) => row.productId)).toEqual(['p-gimbap']);
    expect(getCartItems()).toEqual([]);
  });

  it('ROC-40: 주인이 null이면(요청 때 소비자 로그인이 아니었음) 아무 계정도 건드리지 않는다', () => {
    signInConsumer('c-1');
    addProductToCart(COLA, 2);

    removeProductsFromCart(['p-cola'], null);

    expect(getCartItems()).toHaveLength(1);
  });
});
