import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useParams } from 'react-router';
import { type ApiError, toApiError } from '../../api/apiError';
import { createBehaviorEvent, sendBehaviorEvents } from '../../api/events';
import { getProduct, isProductId, PRODUCT_NOT_FOUND_CODE } from '../../api/products';
import { createVirtualOrder, type VirtualOrder } from '../../api/virtualOrders';
import { useAuth } from '../../auth/useAuth';
import type { CheckoutSubmission } from '../../components/checkout/checkoutTypes';
import { toLoadError } from '../../components/shop/loadError';
import type { ProductDetail, ProductQuantitySelection } from '../../components/shop/productTypes';
import { ROUTES } from '../../routes/paths';
import { isSafeInternalPath } from '../../routes/postLoginPath';
import { ProductDetailPage } from './ProductDetailPage';
import { productDetailQueryKey } from './productQueryKeys';

/**
 * 상세로 이동할 때 넘기는 라우터 상태. 뒤로 가면 진입한 목록(검색·분류 포함)으로 돌아가기 위한 주소다(화면 흐름도).
 * 상품 카드 링크는 아직 넘기지 않아 기본 /shop으로 돌아간다. 분류·검색 목록을 붙이는 ROC-35·36이 넘긴다.
 */
export interface ProductDetailLocationState {
  listPath?: string;
}

/** 라우터 상태의 목록 주소. 없거나 외부 주소면 /shop. */
function readListPath(state: unknown): string {
  if (typeof state !== 'object' || state === null || !('listPath' in state)) {
    return ROUTES.shop.path;
  }
  const { listPath } = state as ProductDetailLocationState;
  return isSafeInternalPath(listPath) ? listPath : ROUTES.shop.path;
}

/**
 * 상세를 불러온 뒤 product_view 이벤트를 1건 보낸다(FR-025). 소비자만 보낸다(운영자는 403 CONSUMER_ONLY).
 * 상세 1회 진입당 1건이다. 상품이 바뀌면 화면이 새로 시작해(ProductDetailContainer의 key) 다시 1건 보낸다.
 * 실패는 화면을 멈추지 않고 오류 코드만 남긴다. 재시도·임시 큐는 ROC-52.
 */
function useProductViewEvent(product: ProductDetail | undefined, canSend: boolean) {
  // 이번 진입에서 보냈는지. StrictMode의 effect 이중 실행과 다시 조회(refetch)로 바뀐 product 객체에 다시 보내지 않는다.
  const hasSentRef = useRef(false);

  useEffect(() => {
    if (!canSend || !product || hasSentRef.current) return;
    hasSentRef.current = true;
    sendBehaviorEvents([createBehaviorEvent('product_view', product.id, product.price)]).catch(
      (error: unknown) => {
        console.warn('[events] product_view 이벤트를 보내지 못했습니다.', toApiError(error).code);
      },
    );
  }, [canSend, product]);
}

interface BuyNowOrderVariables {
  selection: ProductQuantitySelection;
  submission: CheckoutSubmission;
  idempotencyKey: string;
}

/**
 * 바로 구매 주문(POST /virtual-orders, purchasePath 'direct', ROC-34).
 * - 주문은 다시 보내면 중복될 수 있어 자동으로 재시도하지 않는다(retry: false). 사용자가 결제하기를 다시 누를 때만 보낸다.
 * - Idempotency-Key는 결제 모달을 연 한 번의 주문 시도마다 새로 만들고, 그 시도 안에서 실패 후 다시 누르면 같은 값을 쓴다.
 * - 구매 이벤트(virtual_purchase)는 보내지 않는다. 서버가 주문 저장과 같은 트랜잭션에서 기록한다(공통 ADR-028, 백엔드 ROC-117).
 */
function useBuyNowOrder() {
  // 지금 주문 시도의 키. 결제 모달을 열 때·완료 모달을 닫을 때 새로 만든다.
  const [attemptKey, setAttemptKey] = useState(() => crypto.randomUUID());
  const mutation = useMutation<VirtualOrder, ApiError, BuyNowOrderVariables>({
    mutationFn: ({ selection, submission, idempotencyKey }) =>
      createVirtualOrder(
        {
          purchasePath: 'direct',
          items: [{ productId: selection.productId, quantity: selection.quantity }],
          payLabel: submission.payLabel,
        },
        idempotencyKey,
      ),
    retry: false,
  });
  // TanStack Query는 결과 알림을 다음 틱에 묶어 보내 reset()이 바로 화면에 반영되지 않는다.
  // 지난 시도의 오류·완료 주문이 새 모달에 잠깐이라도 보이지 않도록, 지금 시도의 키로 보낸 결과만 쓴다.
  const isCurrentAttempt = mutation.variables?.idempotencyKey === attemptKey;

  /** 새 주문 시도를 시작한다(결제 모달 열기, 완료 모달 닫기). */
  function startNewAttempt() {
    setAttemptKey(crypto.randomUUID());
    mutation.reset();
  }

  function submit(selection: ProductQuantitySelection, submission: CheckoutSubmission) {
    mutation.mutate({ selection, submission, idempotencyKey: attemptKey });
  }

  return {
    startNewAttempt,
    submit,
    isSubmitting: isCurrentAttempt && mutation.isPending,
    // 4xx는 서버 message, 연결 실패·5xx·시간 초과는 통일 문구(toLoadError → getApiErrorMessage).
    error: isCurrentAttempt ? toLoadError(mutation.error) : undefined,
    order: isCurrentAttempt ? mutation.data : undefined,
  };
}

/** 상품 한 개의 상세 조회 화면. 상품마다 새로 시작하도록 key={productId}로 그린다. */
function ProductDetailView({ productId }: { productId: string }) {
  const location = useLocation();
  const auth = useAuth();
  // 가드가 소비자·운영자만 들여보낸다. 가상 주문·행동 이벤트 대상은 소비자뿐이다.
  const isConsumer = auth.status === 'authenticated' && auth.role === 'consumer';

  // 주소의 id가 상품 id 형식이 아니면 요청하지 않는다. 다시 시도해도 같은 결과라 볼 수 없는 상품으로 안내한다.
  const isValidId = isProductId(productId);
  const query = useQuery<ProductDetail, ApiError>({
    queryKey: productDetailQueryKey(productId),
    queryFn: () => getProduct(productId),
    enabled: isValidId,
  });

  useProductViewEvent(query.data, isConsumer);
  const buyNow = useBuyNowOrder();

  // 다시 조회 중 상품이 내려갔으면(404) 보던 상품 대신 판매 종료 안내를 보인다.
  const isUnavailable = !isValidId || query.error?.code === PRODUCT_NOT_FOUND_CODE;
  // 그 밖의 실패는 받은 상품이 없을 때만 오류 화면이다. 보는 중 다시 조회가 실패해도 보던 상품을 그대로 둔다.
  const error = isUnavailable || query.data ? undefined : toLoadError(query.error);

  return (
    <ProductDetailPage
      product={query.data}
      listPath={readListPath(location.state)}
      isLoading={isValidId && query.isPending}
      error={error}
      onRetry={() => void query.refetch()}
      isUnavailable={isUnavailable}
      canPurchase={isConsumer}
      onBuyNow={buyNow.startNewAttempt}
      onSubmitBuyNow={buyNow.submit}
      isSubmittingBuyNow={buyNow.isSubmitting}
      buyNowError={buyNow.error}
      completedOrder={buyNow.order}
      onCloseOrderComplete={buyNow.startNewAttempt}
    />
  );
}

/**
 * SCR-007 상품 상세 조회 연동(ROC-32). GET /products/{productId}를 불러 ProductDetailPage에 넘긴다.
 * 404 PRODUCT_NOT_FOUND와 형식이 틀린 상품 id는 판매가 끝난 상품 안내, 그 밖의 실패는 다시 시도할 수 있는 오류 상태다.
 * 분류 이름(categoryName·categoryPath)은 GET /categories가 백엔드에 없어 넘기지 않는다.
 * 바로 구매 주문(ROC-34)은 이 컨테이너가 요청·상태를 갖고 화면에 넘긴다. 담기는 ROC-38이 콜백으로 연결한다.
 *
 * 같은 라우트 안에서 다른 상품으로 옮겨 가도(A → B → A) 진입마다 조회 이벤트를 보내도록 상품 id를 key로 둔다.
 */
export function ProductDetailContainer() {
  const { productId = '' } = useParams();
  return <ProductDetailView key={productId} productId={productId} />;
}
