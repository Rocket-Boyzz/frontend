import { unexpectedResponseError } from './apiError';
import { getJson, postJson } from './client';
import type { CursorPage } from './cursorPages';
import { IDEMPOTENCY_KEY_HEADER } from './idempotency';

/*
 * 가상 주문 API(백엔드 API 명세 §8, backend VirtualOrderController 기준). 실제 결제·배송은 없다(BR-001).
 * 목록·상세(GET)는 본인 주문만 돌려준다. 상품명·가격·수량은 주문 당시 스냅샷이고, 품목의 imageUrl(지금 대표 이미지)·productStatus(지금 진열 상태)는
 * 주문 당시 값이 아니라 현재 상품 값이다(backend ROC-309). 목록·상세·주문 생성(201) 응답이 같은 품목 모양을 쓴다.
 * 소비자만 부를 수 있다(기업·운영자 403 CONSUMER_ONLY, 탈퇴 계정 403 ACCOUNT_WITHDRAWN).
 * 오류: 400 INVALID_INPUT(details.fields), 400 INVALID_QUANTITY(1~99개), 400 PRODUCT_NOT_LISTED(진열 중이 아님).
 *
 * 품목의 productType(테스트 상품 'upcoming' / 기존 상품 'existing')과 priceRating(내가 이 품목에 한 가격 평가, 안 했으면 null)은
 * 주문 응답 세 곳(생성·목록·상세)이 같게 준다(backend ROC-314, 공통 ADR-073). 가격 평가는 마이페이지 주문 카드 하단에서
 * POST /virtual-orders/{id}/price-ratings로 한 번 저장하고, 행동 이벤트(price_rating)는 보내지 않는다.
 *
 * 구매 이벤트(virtual_purchase)는 서버가 주문 저장과 같은 트랜잭션에서 기록한다(공통 ADR-028, 백엔드 ROC-117).
 * 그래서 브라우저는 주문 뒤에 POST /events로 virtual_purchase를 따로 보내지 않는다(이중 기록 방지).
 */

export const VIRTUAL_ORDERS_PATH = '/virtual-orders';

/** 바로 구매(direct)와 장바구니 결제(cart, ROC-40). */
export type PurchasePath = 'direct' | 'cart';

/** 가격·합계·상품명은 서버가 진열 중인 상품으로 계산하므로 보내지 않는다. */
export interface VirtualOrderRequest {
  purchasePath: PurchasePath;
  items: ReadonlyArray<{ productId: string; quantity: number }>;
  /** 고른 가상 결제 수단 이름(예: '새벽카드'). */
  payLabel: string;
}

/** 품목이 가리키는 상품의 지금 진열 상태(product.status). 'hidden'이면 진열에서 내려가 상세로 갈 수 없다. */
export type OrderItemProductStatus = 'listed' | 'hidden';

/** 상품 유형. 'upcoming'은 기업이 등록한 테스트(출시 예정) 상품이고, 가격 평가는 이 상품만 받는다. */
export type OrderItemProductType = 'existing' | 'upcoming';

/** 가격 평가 답(FR-028): 비싸요 / 적당해요 / 싸요. */
export type PriceRating = 'expensive' | 'fair' | 'cheap';

export interface VirtualOrderItem {
  productId: string;
  /** 주문 당시 상품명. */
  productName: string;
  /** 주문 당시 제시 가격(원). */
  presentedPrice: number;
  quantity: number;
  /** 상품 대표 이미지의 공개 주소. 대표 이미지가 없으면 null이다. 지금 대표 이미지라 주문 당시 이미지와 다를 수 있다. */
  imageUrl: string | null;
  /** 상품의 지금 진열 상태. 내려간 상품도 주문 내역에는 남는다. */
  productStatus: OrderItemProductStatus;
  /** 상품 유형. 가격 평가는 'upcoming'만 받는다. */
  productType: OrderItemProductType;
  /** 내가 이 품목에 한 가격 평가. 아직 하지 않았으면 null이다(키는 응답에 남는다). 진열에서 내려간 상품도 값이 있다. */
  priceRating: PriceRating | null;
}

export interface VirtualOrder {
  id: string;
  orderNo: string;
  purchasePath: string;
  /** 합계(원). 서버는 long이라 21억을 넘을 수 있다. 정수인지만 확인한다. */
  totalAmount: number;
  payLabel: string | null;
  items: VirtualOrderItem[];
  createdAt: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function isProductStatus(value: unknown): value is OrderItemProductStatus {
  return value === 'listed' || value === 'hidden';
}

function isProductType(value: unknown): value is OrderItemProductType {
  return value === 'existing' || value === 'upcoming';
}

function isPriceRating(value: unknown): value is PriceRating {
  return value === 'expensive' || value === 'fair' || value === 'cheap';
}

function readItem(value: unknown): VirtualOrderItem | null {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value.productId) ||
    typeof value.productName !== 'string' ||
    !Number.isInteger(value.presentedPrice) ||
    !Number.isInteger(value.quantity) ||
    (value.imageUrl !== null && typeof value.imageUrl !== 'string') ||
    !isProductStatus(value.productStatus) ||
    !isProductType(value.productType) ||
    (value.priceRating !== null && !isPriceRating(value.priceRating))
  ) {
    return null;
  }
  return {
    productId: value.productId,
    productName: value.productName,
    // Number.isInteger는 타입을 좁히지 않아 위에서 확인한 값을 숫자로 적는다.
    presentedPrice: value.presentedPrice as number,
    quantity: value.quantity as number,
    imageUrl: value.imageUrl as string | null,
    productStatus: value.productStatus,
    productType: value.productType,
    priceRating: value.priceRating as PriceRating | null,
  };
}

function parseVirtualOrder(data: unknown, status: number): VirtualOrder {
  if (
    !isRecord(data) ||
    !isNonEmptyString(data.id) ||
    !isNonEmptyString(data.orderNo) ||
    typeof data.purchasePath !== 'string' ||
    !Number.isInteger(data.totalAmount) ||
    (data.payLabel !== null && typeof data.payLabel !== 'string') ||
    !Array.isArray(data.items) ||
    typeof data.createdAt !== 'string'
  ) {
    throw unexpectedResponseError(status);
  }
  const items: VirtualOrderItem[] = [];
  for (const value of data.items) {
    const item = readItem(value);
    if (!item) throw unexpectedResponseError(status);
    items.push(item);
  }
  return {
    id: data.id,
    orderNo: data.orderNo,
    purchasePath: data.purchasePath,
    totalAmount: data.totalAmount as number,
    payLabel: data.payLabel as string | null,
    items,
    createdAt: data.createdAt,
  };
}

/**
 * 가상 주문을 만든다(201). idempotencyKey는 한 번의 주문 시도마다 부르는 쪽이 만들고,
 * 같은 시도에서 실패 후 다시 보낼 때는 같은 값을 넘긴다. 실패하면 ApiError를 던진다.
 */
export function createVirtualOrder(
  request: VirtualOrderRequest,
  idempotencyKey: string,
): Promise<VirtualOrder> {
  const body: VirtualOrderRequest = {
    purchasePath: request.purchasePath,
    items: request.items.map(({ productId, quantity }) => ({ productId, quantity })),
    payLabel: request.payLabel,
  };
  return postJson(VIRTUAL_ORDERS_PATH, body, parseVirtualOrder, {
    headers: { [IDEMPOTENCY_KEY_HEADER]: idempotencyKey },
  });
}

/** 주문 목록 한 쪽의 크기. 서버 기본값(20)과 같지만 화면이 정한 값이라 명시해 보낸다(허용 1~100). */
export const VIRTUAL_ORDERS_PAGE_SIZE = 20;

export type VirtualOrderPage = CursorPage<VirtualOrder>;

function parseVirtualOrderPage(data: unknown, status: number): VirtualOrderPage {
  if (!isRecord(data) || !Array.isArray(data.items)) throw unexpectedResponseError(status);
  const items = data.items.map((value) => parseVirtualOrder(value, status));
  const nextCursor = isNonEmptyString(data.nextCursor) ? data.nextCursor : null;
  return { items, nextCursor };
}

/**
 * 본인 가상 주문 목록 한 쪽. 서버가 정한 순서(createdAt 내림차순) 그대로 돌려준다.
 * cursor는 이전 응답의 nextCursor이고 첫 쪽은 비운다. nextCursor가 null이면 마지막 쪽이다.
 */
export function getVirtualOrdersPage({
  cursor,
}: { cursor?: string } = {}): Promise<VirtualOrderPage> {
  const params = new URLSearchParams({ size: String(VIRTUAL_ORDERS_PAGE_SIZE) });
  if (cursor) params.set('cursor', cursor);
  return getJson(`${VIRTUAL_ORDERS_PATH}?${params.toString()}`, parseVirtualOrderPage);
}

/**
 * 본인 주문 한 건. 없으면 404 ORDER_NOT_FOUND, 다른 소비자의 주문이면 403 FORBIDDEN_ORDER.
 * 주문 상세 화면은 화면 흐름도에 없어(주문 내역 카드가 품목을 보여 준다) 아직 화면에서 부르지 않는다.
 */
export function getVirtualOrder(orderId: string): Promise<VirtualOrder> {
  return getJson(`${VIRTUAL_ORDERS_PATH}/${encodeURIComponent(orderId)}`, parseVirtualOrder);
}

/** 가격 평가 저장 요청. 백엔드 요청 본문과 같다(Idempotency-Key는 받지 않는다). */
export interface PriceRatingRequest {
  productId: string;
  rating: PriceRating;
}

/** 저장된 가격 평가(201, 감싸지 않은 객체). */
export interface SavedPriceRating {
  virtualOrderId: string;
  productId: string;
  rating: PriceRating;
  createdAt: string;
}

/** 409. 이 품목에는 이미 가격 평가가 저장돼 있다(details.rating이 저장된 값). 네트워크 재시도 때 나므로 화면은 성공처럼 다룬다. */
export const PRICE_RATING_ALREADY_SUBMITTED_CODE = 'PRICE_RATING_ALREADY_SUBMITTED';

function parseSavedPriceRating(data: unknown, status: number): SavedPriceRating {
  if (
    !isRecord(data) ||
    !isNonEmptyString(data.virtualOrderId) ||
    !isNonEmptyString(data.productId) ||
    !isPriceRating(data.rating) ||
    typeof data.createdAt !== 'string'
  ) {
    throw unexpectedResponseError(status);
  }
  return {
    virtualOrderId: data.virtualOrderId,
    productId: data.productId,
    rating: data.rating,
    createdAt: data.createdAt,
  };
}

/**
 * 주문 품목에 가격 평가를 저장한다(201). 품목(주문 + 상품)마다 한 번만 저장되고, 다시 보내면 409 PRICE_RATING_ALREADY_SUBMITTED다.
 * 그 밖의 오류: 400 INVALID_INPUT·PRICE_RATING_NOT_ALLOWED(기존 상품), 403 FORBIDDEN_ORDER·CONSUMER_ONLY·ACCOUNT_WITHDRAWN,
 * 404 ORDER_NOT_FOUND·ORDER_ITEM_NOT_FOUND. 진열에서 내려간 상품도 주문 품목이면 받는다.
 */
export function submitPriceRating(
  virtualOrderId: string,
  request: PriceRatingRequest,
): Promise<SavedPriceRating> {
  const body: PriceRatingRequest = { productId: request.productId, rating: request.rating };
  return postJson(
    `${VIRTUAL_ORDERS_PATH}/${encodeURIComponent(virtualOrderId)}/price-ratings`,
    body,
    parseSavedPriceRating,
  );
}

/** 400. 요청한 상품 중 진열 중이 아닌(내려간·없는) 상품이 있다. details.productIds에 그 상품 id가 요청 순서대로 온다(소문자 uuid). */
export const PRODUCT_NOT_LISTED_CODE = 'PRODUCT_NOT_LISTED';

/** 주문 목록 조회 쿼리 키의 뿌리. 주문이 만들어지면 이 뿌리로 모든 쪽을 무효화한다. 로그아웃하면 캐시와 함께 비운다. */
export const VIRTUAL_ORDERS_QUERY_KEY = ['virtual-orders'] as const;
