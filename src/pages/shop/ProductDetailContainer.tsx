import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useParams } from 'react-router';
import type { ApiError } from '../../api/apiError';
import { getProduct, isProductId, PRODUCT_NOT_FOUND_CODE } from '../../api/products';
import {
  createVirtualOrder,
  VIRTUAL_ORDERS_QUERY_KEY,
  type VirtualOrder,
} from '../../api/virtualOrders';
import { useAuth } from '../../auth/useAuth';
import { useCart } from '../../cart/useCart';
import { ORDER_RESULT_UNKNOWN_MESSAGE } from '../../components/checkout/checkoutMessages';
import type { CheckoutSubmission } from '../../components/checkout/checkoutTypes';
import { toLoadError } from '../../components/shop/loadError';
import type { LoadError } from '../../components/shop/LoadErrorNotice';
import type { ProductDetail, ProductQuantitySelection } from '../../components/shop/productTypes';
import { trackEvent } from '../../events/trackEvent';
import { ROUTES } from '../../routes/paths';
import { isSafeInternalPath } from '../../routes/postLoginPath';
import { createUuidV4 } from '../../utils/uuid';
import { ProductDetailPage } from './ProductDetailPage';
import { findProductCategory } from './productCategoryPath';
import { productDetailQueryKey } from './productQueryKeys';
import { useShopCategories } from './useShopCategories';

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
 * 전송·재시도·임시 큐는 공통 모듈(trackEvent, ROC-52)이 맡고 화면은 기다리지 않는다.
 */
function useProductViewEvent(product: ProductDetail | undefined, canSend: boolean) {
  // 이번 진입에서 보냈는지. StrictMode의 effect 이중 실행과 다시 조회(refetch)로 바뀐 product 객체에 다시 보내지 않는다.
  const hasSentRef = useRef(false);

  useEffect(() => {
    if (!canSend || !product || hasSentRef.current) return;
    hasSentRef.current = true;
    trackEvent('product_view', product.id, product.price);
  }, [canSend, product]);
}

const GATEWAY_STATUSES: ReadonlySet<number> = new Set([502, 503, 504]);

/** 주문 결과를 알 수 없는 실패인지. 응답을 받은 4xx·500은 주문이 저장되지 않았다고 본다. */
function isOrderResultUnknown(error: ApiError): boolean {
  return error.status === null || GATEWAY_STATUSES.has(error.status);
}

function toOrderError(error: ApiError | null): LoadError | undefined {
  if (!error) return undefined;
  if (!isOrderResultUnknown(error)) return toLoadError(error);
  return {
    message: ORDER_RESULT_UNKNOWN_MESSAGE,
    ...(error.requestId && { requestId: error.requestId }),
  };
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
 *   서버는 같은 키·같은 본문의 재요청에 처음 결과를 돌려주고(backend ADR virtual-order-idempotency), 업무 오류(4xx)·500이면 기록을 롤백한다.
 *   바로 구매는 본문(상품·수량)이 시도 안에서 바뀌지 않아 키를 그대로 써도 409 CONFLICT가 나지 않는다.
 * - 구매 이벤트(virtual_purchase)는 보내지 않는다. 서버가 주문 저장과 같은 트랜잭션에서 기록한다(공통 ADR-028, 백엔드 ROC-117).
 */
function useBuyNowOrder() {
  const queryClient = useQueryClient();
  // 지금 주문 시도의 키. 결제 모달을 열 때만 만든다(마운트 때 만들지 않아 키를 만들 수 없는 환경에서도 상세는 열린다).
  const [attemptKey, setAttemptKey] = useState<string | null>(null);
  // 요청을 보낸 뒤 응답이 오기 전인지. isSubmitting prop은 다음 렌더에야 바뀌므로, 같은 렌더 안의 연속 입력은 여기서 막는다.
  const inFlightRef = useRef(false);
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
    // 마이페이지 주문 내역(GET /virtual-orders)에 방금 한 주문이 보이도록 이미 받아 둔 목록을 무효화한다(ROC-40).
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: VIRTUAL_ORDERS_QUERY_KEY });
    },
  });
  // TanStack Query는 결과 알림을 다음 틱에 묶어 보내 reset()이 바로 화면에 반영되지 않는다.
  // 지난 시도의 오류·완료 주문이 새 모달에 잠깐이라도 보이지 않도록, 지금 시도의 키로 보낸 결과만 쓴다.
  const isCurrentAttempt = attemptKey !== null && mutation.variables?.idempotencyKey === attemptKey;

  /** 새 주문 시도를 시작한다(결제 모달 열기). */
  function startNewAttempt() {
    setAttemptKey(createUuidV4());
    inFlightRef.current = false;
    mutation.reset();
  }

  /** 완료 모달을 닫는다. 다음 바로 구매가 새 시도를 시작하므로 키를 비워 둔다. */
  function finishAttempt() {
    setAttemptKey(null);
    inFlightRef.current = false;
    mutation.reset();
  }

  function submit(selection: ProductQuantitySelection, submission: CheckoutSubmission) {
    if (!attemptKey || inFlightRef.current) return;
    inFlightRef.current = true;
    mutation.mutate(
      { selection, submission, idempotencyKey: attemptKey },
      {
        onSettled: () => {
          inFlightRef.current = false;
        },
      },
    );
  }

  return {
    startNewAttempt,
    finishAttempt,
    submit,
    isSubmitting: isCurrentAttempt && mutation.isPending,
    // 4xx는 서버 message, 응답을 받은 500은 통일 문구, 결과를 알 수 없는 실패는 주문 내역 확인 안내.
    error: isCurrentAttempt ? toOrderError(mutation.error) : undefined,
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

  // 분류 이름은 GET /categories 목록에서 상품의 categoryId로 찾는다(ROC-241). 소비자 헤더가 받은 같은 캐시를 쓴다.
  // 목록을 받는 중이거나 실패했거나 id를 찾지 못하면 분류 줄만 숨기고 상품 정보는 그대로 보인다.
  // 상품 id 형식이 틀리면 상품 조회도 하지 않으므로 분류도 부르지 않는다.
  const { categories } = useShopCategories({ enabled: isValidId });
  const category = query.data ? findProductCategory(categories, query.data.categoryId) : undefined;

  useProductViewEvent(query.data, isConsumer);
  const buyNow = useBuyNowOrder();
  const cart = useCart();

  // 담는 값은 지금 화면에 보인 상품(이름·가격·이미지)이다. 선택한 수량만 화면이 넘긴다.
  function handleAddToCart({ quantity }: ProductQuantitySelection) {
    if (!query.data) return;
    const { id, name, price, imageUrl } = query.data;
    cart.addProduct({ id, name, price, imageUrl }, quantity);
  }

  // 다시 조회 중 상품이 내려갔으면(404) 보던 상품 대신 판매 종료 안내를 보인다.
  const isUnavailable = !isValidId || query.error?.code === PRODUCT_NOT_FOUND_CODE;
  // 그 밖의 실패는 받은 상품이 없을 때만 오류 화면이다. 보는 중 다시 조회가 실패해도 보던 상품을 그대로 둔다.
  const error = isUnavailable || query.data ? undefined : toLoadError(query.error);

  return (
    <ProductDetailPage
      product={query.data}
      categoryName={category?.middleName}
      categoryPath={category?.path}
      listPath={readListPath(location.state)}
      isLoading={isValidId && query.isPending}
      error={error}
      onRetry={() => void query.refetch()}
      isUnavailable={isUnavailable}
      canPurchase={isConsumer}
      onAddToCart={handleAddToCart}
      onOpenCart={cart.open}
      onBuyNow={buyNow.startNewAttempt}
      onSubmitBuyNow={buyNow.submit}
      isSubmittingBuyNow={buyNow.isSubmitting}
      buyNowError={buyNow.error}
      completedOrder={buyNow.order}
      onCloseOrderComplete={buyNow.finishAttempt}
    />
  );
}

/**
 * SCR-007 상품 상세 조회 연동(ROC-32). GET /products/{productId}를 불러 ProductDetailPage에 넘긴다.
 * 404 PRODUCT_NOT_FOUND와 형식이 틀린 상품 id는 판매가 끝난 상품 안내, 그 밖의 실패는 다시 시도할 수 있는 오류 상태다.
 * 분류 이름(categoryName·categoryPath)은 GET /categories 목록에서 상품의 categoryId로 찾아 넘긴다(ROC-241).
 * 목록 조회가 실패해도 상품 상세는 막지 않고 분류 줄만 숨긴다.
 * 바로 구매 주문(ROC-34)은 이 컨테이너가 요청·상태를 갖고 화면에 넘긴다.
 * 담기와 모바일 장바구니 아이콘은 소비자 레이아웃의 장바구니(CartProvider, ROC-38)에 연결한다. 담으면 cart_add를 보내되 장바구니 모달은 열지 않는다(ROC-258). 담았다는 알림은 화면(ProductDetailPage)이 보인다.
 *
 * 같은 라우트 안에서 다른 상품으로 옮겨 가도(A → B → A) 진입마다 조회 이벤트를 보내도록 상품 id를 key로 둔다.
 */
export function ProductDetailContainer() {
  const { productId = '' } = useParams();
  return <ProductDetailView key={productId} productId={productId} />;
}
