import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { type ApiError, toApiError } from '../api/apiError';
import { createIdempotencyKey, isResultUnknown } from '../api/idempotency';
import {
  createVirtualOrder,
  VIRTUAL_ORDERS_QUERY_KEY,
  type VirtualOrder,
} from '../api/virtualOrders';
import { ORDER_RESULT_UNKNOWN_MESSAGE } from '../components/checkout/checkoutMessages';
import type {
  CheckoutError,
  CheckoutItem,
  CheckoutSubmission,
} from '../components/checkout/checkoutTypes';
import { toLoadError } from '../components/shop/loadError';
import {
  buildCartOrderRequest,
  NO_ITEMS_TO_CHECKOUT_MESSAGE,
  orderRequestFingerprint,
  readUnlistedProductIds,
  splitUnlistedItems,
  unlistedProductsMessage,
} from './cartCheckout';
import { getCartOwnerId, removeProductsFromCart } from './cartStore';

/** Idempotency-Key 접두어. 키는 `order-{uuid}`처럼 ASCII로만 만든다(서버는 값을 바꾸지 않고 ASCII 255자까지만 받는다). */
const ORDER_KEY_PREFIX = 'order';

/** 결과를 모르는 채 끝난 시도. 같은 내용으로 다시 보낼 때만 이 키를 쓴다. */
interface UnknownAttempt {
  key: string;
  fingerprint: string;
}

export interface CartCheckout {
  /** 결제 모달에 보일 상품. null이면 결제 모달이 닫혀 있다. 열린 뒤에는 장바구니가 바뀌어도 이 목록이 그대로 주문 내용이다. */
  items: readonly CheckoutItem[] | null;
  isSubmitting: boolean;
  error: CheckoutError | undefined;
  /** 주문 완료 화면에 보일 주문. 없으면 완료 화면이 닫혀 있다. */
  order: VirtualOrder | null;
  /** 장바구니 모달의 '가상 결제하기'. 지금 장바구니 상품 전체로 결제 모달을 연다. */
  open: (items: readonly CheckoutItem[]) => void;
  /** 결제 모달의 '가상 결제하기'. */
  submit: (submission: CheckoutSubmission) => void;
  /** 결제 모달만 닫는다(장바구니는 그대로). 요청 중에는 닫히지 않는다. */
  close: () => void;
  /** 완료 화면을 닫는다. */
  finish: () => void;
  /** 주소가 바뀔 때 결제·완료 화면을 닫는다. 요청이 나가 있는 동안에는 두고 응답을 기다린다. */
  dismiss: () => void;
}

/**
 * 장바구니 가상 결제(POST /virtual-orders, purchasePath 'cart', ROC-40).
 *
 * - 결제 모달이 열린 시점의 장바구니 상품을 그대로 주문 내용으로 쓴다(보인 것 = 보낸 것). 판매 종료 상품을 뺄 때만 갱신한다.
 * - 주문은 자동으로 다시 보내지 않는다. 사용자가 결제하기를 다시 누를 때만 보낸다. 요청 중에는 다시 눌러도 무시한다.
 * - Idempotency-Key: 시도마다 새로 만든다. 결과를 모를 때(응답 없음·5xx·2xx 본문 이상, isResultUnknown)만 기억해 두고,
 *   같은 내용(상품·수량·순서·결제 수단 이름)으로 다시 보낼 때 같은 키를 쓴다(서버가 처음 결과를 돌려줘 중복 주문이 없다).
 *   내용이 달라지면 새 키다. 같은 키에 다른 본문은 409 CONFLICT다. 201·4xx를 받으면 키를 버린다(서버도 4xx면 기록을 롤백한다).
 * - 201: 주문한 상품만 장바구니에서 빼고 주문 목록 조회를 무효화한 뒤 완료 화면을 보인다.
 * - 400 PRODUCT_NOT_LISTED: 판매 종료 상품을 장바구니에서 빼고 남은 상품으로 다시 결제하게 한다. 안내는 결제 모달의 기존 오류 자리를 쓴다.
 * - 구매 이벤트(virtual_purchase)는 보내지 않는다. 서버가 주문과 함께 기록한다(공통 ADR-028, frontend ADR 2026-10-30-behavior-event-delivery).
 */
export function useCartCheckout(): CartCheckout {
  const queryClient = useQueryClient();
  const [items, setItems] = useState<readonly CheckoutItem[] | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<CheckoutError | undefined>();
  const [order, setOrder] = useState<VirtualOrder | null>(null);
  // 같은 렌더 안의 연속 입력은 isSubmitting이 아직 false라 막지 못한다. 요청을 보낸 뒤 응답 전까지는 여기서 막는다.
  const inFlightRef = useRef(false);
  const unknownAttemptRef = useRef<UnknownAttempt | null>(null);
  // 결제 모달을 연 화면(location.key)과 지금 화면. 요청 중 주소가 바뀌면 다른 화면 위에 오류를 띄우지 않으려고 비교한다.
  const { key: locationKey } = useLocation();
  const currentLocationKeyRef = useRef(locationKey);
  const openedLocationKeyRef = useRef(locationKey);
  useEffect(() => {
    currentLocationKeyRef.current = locationKey;
  }, [locationKey]);

  function open(nextItems: readonly CheckoutItem[]) {
    openedLocationKeyRef.current = locationKey;
    // 장바구니 행의 썸네일 주소 같은 나머지 값은 주문에 필요 없어 떼어 낸다.
    setItems(
      nextItems.map(({ productId, productName, price, quantity }) => ({
        productId,
        productName,
        price,
        quantity,
      })),
    );
    setError(undefined);
  }

  function close() {
    if (inFlightRef.current) return;
    setItems(null);
    setError(undefined);
  }

  function finish() {
    setOrder(null);
  }

  function dismiss() {
    if (isSubmitting) return;
    setItems(null);
    setError(undefined);
    setOrder(null);
  }

  /** 이번 요청에 쓸 키. 결과를 모른 직전 시도와 내용이 같으면 그 키, 아니면 새 키(만들 수 없으면 null). */
  function keyFor(fingerprint: string): string | null {
    const unknown = unknownAttemptRef.current;
    if (unknown?.fingerprint === fingerprint) return unknown.key;
    try {
      return createIdempotencyKey(ORDER_KEY_PREFIX);
    } catch {
      // crypto가 없는 환경. 키 없이 보내면 서버가 400이라 보내지 않고 기본 오류 안내만 보인다.
      return null;
    }
  }

  function handleCreated(
    created: VirtualOrder,
    ordered: readonly CheckoutItem[],
    owner: string | null,
  ) {
    unknownAttemptRef.current = null;
    // 주문한 상품만, 요청을 보낸 때의 계정 장바구니에서 뺀다. 그 사이 다른 탭이 담은 상품은 남고,
    // 응답 전에 로그아웃하거나 다른 소비자가 로그인했어도 지금 계정의 장바구니는 건드리지 않는다.
    // 저장에 실패해도 이번 방문 동안은 메모리에서 빠진다(cartStore).
    removeProductsFromCart(
      ordered.map((item) => item.productId),
      owner,
    );
    void queryClient.invalidateQueries({ queryKey: VIRTUAL_ORDERS_QUERY_KEY });
    setItems(null);
    setOrder(created);
  }

  function handleFailed(
    failure: ApiError,
    ordered: readonly CheckoutItem[],
    attempt: UnknownAttempt,
    owner: string | null,
  ) {
    // 요청 중 주소가 바뀌었으면 결제 모달은 이미 다른 화면 위에 있다. 오류를 띄우지 않고 닫는다(키·장바구니 규칙은 아래에서 그대로 한다).
    const hasLeftScreen = currentLocationKeyRef.current !== openedLocationKeyRef.current;
    if (hasLeftScreen) setItems(null);

    if (isResultUnknown(failure)) {
      unknownAttemptRef.current = attempt;
      if (hasLeftScreen) return;
      setError({
        message: ORDER_RESULT_UNKNOWN_MESSAGE,
        ...(failure.requestId && { requestId: failure.requestId }),
      });
      return;
    }
    // 서버가 업무 오류(409 CONFLICT 포함)로 답했으면 결과를 아는 것이다. 키를 버려 다음 시도는 새 키로 보낸다.
    unknownAttemptRef.current = null;

    const { unlisted, remaining } = splitUnlistedItems(ordered, readUnlistedProductIds(failure));
    if (unlisted.length === 0) {
      if (!hasLeftScreen) setError(toLoadError(failure));
      return;
    }
    removeProductsFromCart(
      unlisted.map((item) => item.productId),
      owner,
    );
    if (hasLeftScreen) return;
    setItems(remaining);
    setError({
      message: unlistedProductsMessage(unlisted.length, remaining.length),
      ...(failure.requestId && { requestId: failure.requestId }),
    });
  }

  function submit(submission: CheckoutSubmission) {
    if (inFlightRef.current || items === null) return;
    if (items.length === 0) {
      setError({ message: NO_ITEMS_TO_CHECKOUT_MESSAGE });
      return;
    }
    const request = buildCartOrderRequest(items, submission.payLabel);
    const fingerprint = orderRequestFingerprint(request);
    const key = keyFor(fingerprint);
    if (key === null) {
      setError({});
      return;
    }

    inFlightRef.current = true;
    setIsSubmitting(true);
    setError(undefined);
    const ordered = items;
    // 요청을 보낸 때의 장바구니 주인. 응답이 올 때 로그인 계정이 바뀌었어도 이 계정의 장바구니에서 뺀다.
    const owner = getCartOwnerId();
    createVirtualOrder(request, key)
      .then(
        (created) => handleCreated(created, ordered, owner),
        (cause: unknown) => handleFailed(toApiError(cause), ordered, { key, fingerprint }, owner),
      )
      .finally(() => {
        inFlightRef.current = false;
        setIsSubmitting(false);
      });
  }

  return { items, isSubmitting, error, order, open, submit, close, finish, dismiss };
}
