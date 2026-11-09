import { getSession, sessionAuthSource } from '../auth/session';
import type { CartItem } from '../components/cart/cartTypes';
import {
  addCartItem,
  changeCartQuantity,
  type CartProduct,
  MAX_CART_QUANTITY,
  removeCartItem,
  removeCartItems,
} from './cartItems';

/*
 * 로컬 장바구니(ROC-38). 장바구니 내용은 이 브라우저의 localStorage에만 두고 서버에는 보내지 않는다(BR-008, 장바구니 API 없음).
 * 소비자 계정마다 키를 나눠 다른 계정이 로그인해도 앞 계정의 장바구니가 보이지 않는다. 로그아웃해도 지우지 않아
 * 같은 계정이 다시 로그인하면 복원된다(사용자 결정 2026-11-09). 1차 분석 결과처럼 로그아웃 때 지우는 데이터가 아니라서
 * signOutCleanup에 등록하지 않는다.
 */

/** 키는 `<접두사><consumerId>`이고 값은 장바구니 행 배열(JSON)이다. 이벤트 큐 키 규칙(rocket.behaviorEventQueue.v1:)과 맞췄다. */
export const CART_KEY_PREFIX = 'rocket.cart.v1:';

const EMPTY_ITEMS: readonly CartItem[] = [];

type Listener = () => void;

/** 지금 계정의 장바구니 사본. 같은 값이면 같은 객체를 돌려줘야 해서(useSyncExternalStore) 바뀔 때만 새로 만든다. */
interface CartCache {
  owner: string | null;
  items: readonly CartItem[];
  /**
   * 마지막 저장이 실패해 이 사본이 저장 값보다 새로운 상태. 이때는 저장 값을 다시 읽으면(읽기는 되고 쓰기만 안 될 수 있다)
   * 메모리에만 있던 담기가 옛 저장 값으로 되돌아가므로 사본을 기준으로 삼는다.
   */
  isUnsaved: boolean;
}

let cache: CartCache = { owner: null, items: EMPTY_ITEMS, isUnsaved: false };
const listeners = new Set<Listener>();
let hasWarned = false;

function warnOnce(message: string, error: unknown) {
  if (hasWarned) return;
  hasWarned = true;
  // 오류 이름만 남긴다. 장바구니 내용·계정 id는 로그에 쓰지 않는다.
  console.warn(message, error instanceof Error ? error.name : typeof error);
}

/** 장바구니 주인. 요청 토큰과 같은 세션의 소비자만 쓴다(기업·운영자·비로그인은 null). */
function getOwner(): string | null {
  const session = getSession();
  return session?.role === 'consumer' ? session.consumer.id : null;
}

function cartKey(owner: string): string {
  return `${CART_KEY_PREFIX}${owner}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isCartItem(value: unknown): value is CartItem {
  return (
    isRecord(value) &&
    typeof value.productId === 'string' &&
    value.productId !== '' &&
    typeof value.productName === 'string' &&
    typeof value.price === 'number' &&
    Number.isInteger(value.price) &&
    value.price >= 0 &&
    typeof value.quantity === 'number' &&
    Number.isInteger(value.quantity) &&
    value.quantity >= 1 &&
    value.quantity <= MAX_CART_QUANTITY &&
    typeof value.imageUrl === 'string'
  );
}

/** 저장된 JSON을 행 목록으로 바꾼다. 모양이 틀린 행과 같은 상품의 중복 행(처음 것만 남김)은 버린다. */
function parseItems(raw: string): readonly CartItem[] {
  const value: unknown = JSON.parse(raw);
  if (!Array.isArray(value)) return EMPTY_ITEMS;
  const seen = new Set<string>();
  const items: CartItem[] = [];
  for (const entry of value) {
    if (!isCartItem(entry) || seen.has(entry.productId)) continue;
    seen.add(entry.productId);
    items.push({
      productId: entry.productId,
      productName: entry.productName,
      price: entry.price,
      quantity: entry.quantity,
      imageUrl: entry.imageUrl,
    });
  }
  return items.length === 0 ? EMPTY_ITEMS : items;
}

/**
 * 저장소에서 그 계정의 장바구니를 읽는다. 저장된 것이 없으면 빈 장바구니.
 * 저장소에 접근할 수 없으면(사생활 보호 모드·차단) null: 부르는 쪽이 메모리 사본을 쓴다.
 * 값이 깨졌으면(JSON이 아님) 빈 장바구니로 다루고, 다음에 저장할 때 덮어쓴다.
 */
function readStored(owner: string): readonly CartItem[] | null {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(cartKey(owner));
  } catch (error) {
    warnOnce('[cart] 저장소에 접근할 수 없어 장바구니를 메모리에만 둡니다.', error);
    return null;
  }
  if (raw === null) return EMPTY_ITEMS;
  try {
    return parseItems(raw);
  } catch (error) {
    warnOnce('[cart] 저장된 장바구니가 깨져 빈 장바구니로 시작합니다.', error);
    return EMPTY_ITEMS;
  }
}

/** 저장했으면 true. 용량 초과·접근 불가면 false(이번 방문 동안은 메모리 사본으로 계속 쓴다). */
function writeStored(owner: string, items: readonly CartItem[]): boolean {
  try {
    window.localStorage.setItem(cartKey(owner), JSON.stringify(items));
    return true;
  } catch (error) {
    warnOnce('[cart] 장바구니를 저장하지 못했습니다. 새로고침하면 사라질 수 있습니다.', error);
    return false;
  }
}

function notify() {
  listeners.forEach((listener) => listener());
}

/** 로그인 계정이 바뀌었으면 사본을 그 계정의 저장 값으로 바꾼다. */
function syncOwner(): CartCache {
  const owner = getOwner();
  if (cache.owner !== owner) {
    cache = {
      owner,
      items: owner === null ? EMPTY_ITEMS : (readStored(owner) ?? EMPTY_ITEMS),
      isUnsaved: false,
    };
  }
  return cache;
}

/** 지금 계정의 장바구니. 비로그인·소비자가 아니면 빈 목록. */
export function getCartItems(): readonly CartItem[] {
  return syncOwner().items;
}

/**
 * 저장 값 위에서 고쳐 저장한다. 다른 탭이 방금 바꾼 내용을 덮어쓰지 않도록 쓰기 직전에 다시 읽는다.
 * 단, 앞선 저장이 실패한 상태(isUnsaved)면 메모리 사본이 더 새로우므로 다시 읽지 않고 사본 위에서 고친다.
 * 소비자 로그인이 아니면 아무것도 하지 않는다.
 */
function mutate<T>(
  change: (items: readonly CartItem[]) => { items: readonly CartItem[]; result: T },
  fallback: T,
): T {
  const { owner, items: cached, isUnsaved } = syncOwner();
  if (owner === null) return fallback;
  const { items, result } = change((isUnsaved ? null : readStored(owner)) ?? cached);
  cache = { owner, items, isUnsaved: !writeStored(owner, items) };
  notify();
  return result;
}

/**
 * 상품을 담는다. 같은 상품은 한 행으로 합치고 합친 수량이 99를 넘으면 99로 맞춘다.
 * 이번 담기로 실제로 늘어난 수량을 돌려준다(cart_add 이벤트를 보낼지 정하는 기준). 담을 수 없는 상태면 0.
 */
export function addProductToCart(product: CartProduct, quantity: number): number {
  return mutate((items) => {
    const { items: next, added } = addCartItem(items, product, quantity);
    return { items: next, result: added };
  }, 0);
}

/** 수량을 바꾼다. 0 이하는 삭제다. */
export function setCartItemQuantity(productId: string, quantity: number): void {
  mutate(
    (items) => ({ items: changeCartQuantity(items, productId, quantity), result: undefined }),
    undefined,
  );
}

export function removeProductFromCart(productId: string): void {
  mutate((items) => ({ items: removeCartItem(items, productId), result: undefined }), undefined);
}

/** 지금 장바구니 주인(로그인한 소비자 id). 비로그인·기업·운영자면 null. 요청을 보낸 때의 주인을 기억해 두는 데 쓴다. */
export function getCartOwnerId(): string | null {
  return syncOwner().owner;
}

/**
 * 여러 상품을 한 번에 뺀다(ROC-40: 주문한 상품, 판매가 끝나 주문할 수 없는 상품). 한 번에 저장하고 한 번만 알린다.
 * 저장하지 못해도 메모리 사본에서는 빠지고 화면은 멈추지 않는다(위 mutate와 같은 규칙, ADR 2026-11-09-local-cart-storage).
 *
 * owner를 주면 그 계정의 장바구니에서 뺀다. 주문 요청을 보낸 뒤 응답 전에 로그아웃하거나 다른 소비자가 로그인해도
 * 응답이 온 시점의 계정 장바구니를 건드리지 않게 하려는 것이다. 지금 계정이 아니면 그 계정의 저장 값만 고치고
 * 지금 계정의 사본·알림은 그대로 둔다. null이면(요청 때 소비자 로그인이 아니었음) 아무것도 하지 않는다.
 * 생략하면 지금 계정이다.
 */
export function removeProductsFromCart(productIds: readonly string[], owner?: string | null): void {
  const current = syncOwner().owner;
  const target = owner === undefined ? current : owner;
  if (target === null) return;
  if (target === current) {
    mutate(
      (items) => ({ items: removeCartItems(items, productIds), result: undefined }),
      undefined,
    );
    return;
  }
  const stored = readStored(target);
  if (stored === null) return;
  const next = removeCartItems(stored, productIds);
  if (next !== stored) writeStored(target, next);
}

/**
 * 장바구니가 바뀔 때(담기·수량 변경·삭제, 계정 전환, 다른 탭의 변경)를 알린다.
 * 계정 전환은 요청 토큰과 같은 세션(session.ts)을 구독해 안다. 화면용 인증 상태(AuthState)에는 계정 id가 없다.
 * 다른 탭은 storage 이벤트로 따라간다(같은 계정 키만).
 */
export function subscribeCart(listener: Listener): () => void {
  listeners.add(listener);
  const unsubscribeSession = sessionAuthSource.subscribe(listener);

  const handleStorage = (event: StorageEvent) => {
    const { owner, isUnsaved } = cache;
    // 저장하지 못한 변경이 있으면 저장 값으로 되돌리지 않는다.
    if (owner === null || isUnsaved) return;
    // key가 null이면 저장소 전체 비우기(clear)다. 지금 계정의 키가 아니면 무시한다.
    if (event.key !== null && event.key !== cartKey(owner)) return;
    cache = { owner, items: readStored(owner) ?? cache.items, isUnsaved: false };
    notify();
  };
  window.addEventListener('storage', handleStorage);

  return () => {
    listeners.delete(listener);
    unsubscribeSession();
    window.removeEventListener('storage', handleStorage);
  };
}

/** 테스트용. 메모리 사본만 비운다(저장소는 그대로라 새로고침 직후와 같다). */
export function resetCartStoreForTest(): void {
  cache = { owner: null, items: EMPTY_ITEMS, isUnsaved: false };
  hasWarned = false;
}
