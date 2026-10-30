import { unexpectedResponseError } from './apiError';
import { postJson } from './client';

/*
 * 가상 주문 API(백엔드 API 명세 §8, backend VirtualOrderController 기준). 실제 결제·배송은 없다(BR-001).
 * 소비자만 부를 수 있다(기업·운영자 403 CONSUMER_ONLY, 탈퇴 계정 403 ACCOUNT_WITHDRAWN).
 * 오류: 400 INVALID_INPUT(details.fields), 400 INVALID_QUANTITY(1~99개), 400 PRODUCT_NOT_LISTED(진열 중이 아님).
 *
 * 구매 이벤트(virtual_purchase)는 서버가 주문 저장과 같은 트랜잭션에서 기록한다(공통 ADR-028, 백엔드 ROC-117).
 * 그래서 브라우저는 주문 뒤에 POST /events로 virtual_purchase를 따로 보내지 않는다(이중 기록 방지).
 */

export const VIRTUAL_ORDERS_PATH = '/virtual-orders';

/** 쓰기 중복 방지 헤더(api-convention). 백엔드는 ROC-126부터 읽는다. */
export const IDEMPOTENCY_KEY_HEADER = 'Idempotency-Key';

/** 바로 구매(direct)와 장바구니 결제(cart, ROC-40). */
export type PurchasePath = 'direct' | 'cart';

/** 가격·합계·상품명은 서버가 진열 중인 상품으로 계산하므로 보내지 않는다. */
export interface VirtualOrderRequest {
  purchasePath: PurchasePath;
  items: ReadonlyArray<{ productId: string; quantity: number }>;
  /** 고른 가상 결제 수단 이름(예: '새벽카드'). */
  payLabel: string;
}

export interface VirtualOrderItem {
  productId: string;
  /** 주문 당시 상품명. */
  productName: string;
  /** 주문 당시 제시 가격(원). */
  presentedPrice: number;
  quantity: number;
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

function readItem(value: unknown): VirtualOrderItem | null {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value.productId) ||
    typeof value.productName !== 'string' ||
    !Number.isInteger(value.presentedPrice) ||
    !Number.isInteger(value.quantity)
  ) {
    return null;
  }
  return {
    productId: value.productId,
    productName: value.productName,
    // Number.isInteger는 타입을 좁히지 않아 위에서 확인한 값을 숫자로 적는다.
    presentedPrice: value.presentedPrice as number,
    quantity: value.quantity as number,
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
