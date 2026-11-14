import { useState, type KeyboardEvent } from 'react';
import { flushSync } from 'react-dom';
import { Link } from 'react-router';
import { CheckoutModal } from '../../components/checkout/CheckoutModal';
import type {
  CheckoutError,
  CheckoutSubmission,
  CompletedOrder,
} from '../../components/checkout/checkoutTypes';
import { OrderCompleteModal } from '../../components/checkout/OrderCompleteModal';
import {
  CONSUMER_CONTAINER_CLASS,
  STICKY_BAR_BASE_CLASS,
} from '../../components/consumer/consumerMenu';
import { formatPrice } from '../../components/shop/formatPrice';
import { type LoadError, LoadErrorNotice } from '../../components/shop/LoadErrorNotice';
import { ProductImage } from '../../components/shop/ProductImage';
import type { ProductDetail, ProductQuantitySelection } from '../../components/shop/productTypes';
import {
  Button,
  buttonClassName,
  ExitPresence,
  Icon,
  QTY_STEPPER_MIN,
  QtyStepper,
  Skeleton,
  SkeletonGroup,
  Toast,
} from '../../components/ui';
import { cx, FOCUS_RING, ICON_BUTTON_CLASS } from '../../components/ui/classNames';
import { ROUTES } from '../../routes/paths';
import { useDocumentTitle } from '../../routes/useDocumentTitle';
import { DESKTOP_MEDIA_QUERY, useMediaQuery } from '../../utils/useMediaQuery';

const SCREEN_ID = 'SCR-007';

/** 배송 안내(98:336). 가상 쇼핑이라 모든 상품이 같다. */
export const VIRTUAL_DELIVERY_TEXT = '가상 배송 · 실제 배송은 없어요';

/*
 * 데스크톱(1280px 이상)은 소비자 본문 너비(1152)를 쓰고, 모바일(102:1149)은 대표 이미지가 화면 너비 전체를 채우므로
 * 본문 바깥 여백 없이 각 영역이 좌우 16px을 둔다.
 */
const DETAIL_CONTAINER_CLASS = 'xl:mx-auto xl:box-content xl:max-w-288 xl:px-4';

/** 모바일 하단 고정 행동 바 높이: 위 테두리 1 + 위아래 12 + 버튼 48. 본문 끝을 이만큼 띄운다. */
const ACTION_BAR_SPACER_CLASS = 'h-18.25';

/** 담기 알림 문구(ROC-258). */
const CART_ADDED_MESSAGE = '장바구니에 담았어요';

/**
 * 담기 알림 위치. 모바일(xl 미만)은 하단 행동 바(18.25 = 73px) 위로 16px 띄워 바를 가리지 않고(22.25 = 89px),
 * 데스크톱(xl 이상)은 행동 바가 없어 Toast 기본 위치(아래 48px)를 쓴다.
 */
const CART_ADDED_TOAST_PLACEMENT = 'inset-x-4 bottom-22.25 xl:bottom-12';

export interface ProductDetailPageProps {
  product?: ProductDetail;
  /** 상품의 중분류 이름(GET /categories). 경로 표시와 모바일 상단 제목에 쓴다. */
  categoryName?: string;
  /** '분류' 줄에 보여 줄 분류 경로. 예: ['식품', '스낵/과자', '스낵']. 없으면 categoryName만 쓰고, 둘 다 없으면 줄을 숨긴다. */
  categoryPath?: readonly string[];
  /** '장보기'·'이전 목록으로'·모바일 뒤로 가기가 가는 주소. 들어온 목록(검색·분류 포함)을 넘긴다. 기본은 /shop. */
  listPath?: string;
  isLoading?: boolean;
  /** 조회 실패. 있으면 오류 상태다(message가 없으면 기본 문구). 서버 오류의 message·requestId를 넘긴다. */
  error?: LoadError;
  onRetry?: () => void;
  /** 볼 수 없는 상품(진열 종료·중단, 404). 199:2280·199:2321 안내를 보여 준다. */
  isUnavailable?: boolean;
  /**
   * 담기·구매를 할 수 있는 사용자인지. 운영자는 장보기를 볼 수 있지만 가상 주문·이벤트 대상이 아니라 false를 넘긴다.
   * false면 수량·합계·담기·구매 영역을 숨긴다. 역할 판단 연결은 ROC-32·33.
   */
  canPurchase?: boolean;
  /**
   * 장바구니 담기. 저장·cart_add 이벤트는 ProductDetailContainer가 CartProvider로 한다(ROC-38).
   * 장바구니 모달은 열지 않는다. 화면이 "장바구니에 담았어요" 알림(Toast)을 보인다(ROC-258).
   */
  onAddToCart?: (selection: ProductQuantitySelection) => void;
  /**
   * '바로 구매'를 누를 때. 화면은 이와 함께 그 상품·수량으로 가상 주문·결제 모달(SCR-009)을 연다.
   * 모달 안에서 결제하기를 누른 것은 onSubmitBuyNow로 따로 넘긴다.
   */
  onBuyNow?: (selection: ProductQuantitySelection) => void;
  /**
   * 바로 구매 모달의 '가상 결제하기'(동의 후). 누를 때의 상품·수량과 고른 결제 수단을 넘긴다.
   * 주문 요청(POST /virtual-orders, purchasePath 'direct')은 부르는 쪽이 한다(ROC-34).
   */
  onSubmitBuyNow?: (selection: ProductQuantitySelection, submission: CheckoutSubmission) => void;
  /** 바로 구매 주문 요청 중. 결제 모달이 처리 중 단계로 바뀌고 닫을 수 없다(ROC-34). */
  isSubmittingBuyNow?: boolean;
  /** 바로 구매 주문 실패. 결제 모달에 문구·요청 ID를 보이고 다시 누를 수 있다(ROC-34). */
  buyNowError?: CheckoutError;
  /** 바로 구매로 만든 주문. 있으면 결제 모달 대신 가상 주문 완료 모달(SCR-010)을 보인다(ROC-34). */
  completedOrder?: CompletedOrder;
  /** 완료 모달의 '쇼핑 계속하기'·닫기. 화면은 결제 모달도 닫고 상세로 돌아간다. 부르는 쪽은 completedOrder를 비운다. */
  onCloseOrderComplete?: () => void;
  /** 모바일 상단 장바구니 아이콘. canPurchase가 false면 두지 않는다. 누르면 장바구니 모달(CartProvider)을 연다. */
  onOpenCart?: () => void;
}

const TEXT_LINK_CLASS = cx('rounded-xs hover:text-fg', FOCUS_RING);

function Breadcrumb({
  listPath,
  categoryName,
  productName,
}: {
  listPath: string;
  categoryName?: string;
  productName: string;
}) {
  return (
    <nav aria-label="경로">
      <ol className="flex flex-wrap items-center gap-1.5 text-body-sm">
        <li>
          <Link to={listPath} className={cx('flex items-center gap-1.5 text-sub', TEXT_LINK_CLASS)}>
            <Icon name="back" size={16} />
            장보기
          </Link>
        </li>
        {categoryName && (
          <>
            <li aria-hidden="true" className="flex text-cap">
              <Icon name="next" size={16} />
            </li>
            <li className="text-sub">{categoryName}</li>
          </>
        )}
        <li aria-hidden="true" className="flex text-cap">
          <Icon name="next" size={16} />
        </li>
        <li aria-current="page" className="text-body-sm-strong text-fg">
          {productName}
        </li>
      </ol>
    </nav>
  );
}

interface FactsProps {
  unitLabel: string;
  categoryText: string;
  className?: string;
}

/** 용량·구성 / 분류 / 배송(98:327, 모바일 102:1165). 모바일 프레임에는 용량·구성 줄이 없어 1280px 이상에서만 보인다. */
function ProductFacts({ unitLabel, categoryText, className }: FactsProps) {
  const rows = [
    { label: '용량·구성', value: unitLabel, desktopOnly: true },
    { label: '분류', value: categoryText, desktopOnly: false },
    { label: '배송', value: VIRTUAL_DELIVERY_TEXT, desktopOnly: false },
  ].filter(
    // 분류 이름을 받지 못했거나 찾지 못했으면 빈 칸 대신 분류 줄만 숨긴다(ROC-241). 다른 줄은 값이 비어도 그대로 둔다.
    (row) => row.label !== '분류' || row.value !== '',
  );
  return (
    <dl className={cx('flex flex-col gap-2.5', className)}>
      {rows.map((row) => (
        <div
          key={row.label}
          className={cx(
            'flex gap-3 text-caption xl:gap-4 xl:text-body-sm',
            row.desktopOnly && 'hidden xl:flex',
          )}
        >
          <dt className="shrink-0 text-cap xl:w-22">{row.label}</dt>
          <dd className="min-w-0 flex-1 text-fg">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

type DetailTab = 'description' | 'info';

const DETAIL_TABS: ReadonlyArray<{ id: DetailTab; label: string }> = [
  { id: 'description', label: '상품 설명' },
  { id: 'info', label: '상품 정보' },
];

interface ProductBodyProps {
  product: ProductDetail;
  categoryName?: string;
  categoryText: string;
  listPath: string;
  canPurchase: boolean;
  onAddToCart?: (selection: ProductQuantitySelection) => void;
  onBuyNow?: (selection: ProductQuantitySelection) => void;
  onSubmitBuyNow?: (selection: ProductQuantitySelection, submission: CheckoutSubmission) => void;
  isSubmittingBuyNow: boolean;
  buyNowError?: CheckoutError;
  completedOrder?: CompletedOrder;
  onCloseOrderComplete?: () => void;
  onOpenCart?: () => void;
}

/** 상품 한 개의 상세. 수량은 화면 안 상태라, 다른 상품으로 바뀌면 key로 새로 시작한다. */
function ProductBody({
  product,
  categoryName,
  categoryText,
  listPath,
  canPurchase,
  onAddToCart,
  onBuyNow,
  onSubmitBuyNow,
  isSubmittingBuyNow,
  buyNowError,
  completedOrder,
  onCloseOrderComplete,
  onOpenCart,
}: ProductBodyProps) {
  const [quantity, setQuantity] = useState(QTY_STEPPER_MIN);
  // 바로 구매 모달에 담은 수량. 모달이 열린 동안 뒤의 수량을 바꿔도 주문 내용은 누른 때 그대로다. null이면 닫힘.
  const [buyNowQuantity, setBuyNowQuantity] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<DetailTab>('description');
  const [isAddedToastOpen, setIsAddedToastOpen] = useState(false);
  const selection: ProductQuantitySelection = { productId: product.id, quantity };
  // 표시 가격 × 수량. 할인·반올림 없이 받은 가격으로만 계산한다(D11).
  const total = product.price * quantity;

  function handleAddToCart() {
    onAddToCart?.(selection);
    // 알림이 떠 있는 중에 다시 담으면 한 번 닫았다 열어 표시 시간을 처음부터 다시 세고, 화면 읽기 프로그램이 문구를 다시 읽게 한다.
    flushSync(() => setIsAddedToastOpen(false));
    setIsAddedToastOpen(true);
  }

  function handleBuyNow() {
    onBuyNow?.(selection);
    setBuyNowQuantity(quantity);
  }

  function handleCloseOrderComplete() {
    setBuyNowQuantity(null);
    onCloseOrderComplete?.();
  }

  // 탭 목록은 데스크톱(xl)에서만 보인다. 모바일에서는 설명 본문이 늘 보이므로 tabpanel 역할을 빼서 없는 탭과 이어진 것처럼 읽히지 않게 한다.
  const isTabListVisible = useMediaQuery(DESKTOP_MEDIA_QUERY, true);
  const panelRole = isTabListVisible ? 'tabpanel' : undefined;

  function handleTabKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const tabIds = DETAIL_TABS.map((tab) => tab.id);
    const currentIndex = tabIds.indexOf(activeTab);
    let nextIndex: number;
    switch (event.key) {
      case 'ArrowLeft':
        nextIndex = (currentIndex - 1 + tabIds.length) % tabIds.length;
        break;
      case 'ArrowRight':
        nextIndex = (currentIndex + 1) % tabIds.length;
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = tabIds.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    const nextTab = tabIds[nextIndex];
    setActiveTab(nextTab);
    document.getElementById(`detail-tab-${nextTab}`)?.focus();
  }

  return (
    <>
      {/*
        모바일 상단 바(102:1150). 이 요소가 있으면 레이아웃이 모바일 헤더·하단 탭을 숨긴다.
        스크롤해도 위에 고정한다(ROC-340). 소비자 헤더 고정 줄과 같은 쌓임 순서·배경을 쓰고, Figma에 없는 아래 테두리는 두지 않는다.
        높이 48(위아래 12 + 아이콘 24)은 index.css의 모바일 scroll-padding-top과 같이 바꾼다.
      */}
      <div
        data-own-mobile-chrome=""
        className={cx(STICKY_BAR_BASE_CLASS, 'flex items-center gap-2 py-3 pr-4 pl-3 xl:hidden')}
      >
        <Link to={listPath} aria-label="이전 목록으로" className={cx(ICON_BUTTON_CLASS, 'text-fg')}>
          <Icon name="back" />
        </Link>
        <p className="min-w-0 flex-1 truncate text-body-strong text-fg">{categoryName}</p>
        {/* 장바구니는 담기·구매와 같은 기준으로, 담을 수 없는 사용자(운영자)에게는 두지 않는다. */}
        {canPurchase && (
          <button
            type="button"
            aria-label="장바구니"
            onClick={onOpenCart}
            className={cx(ICON_BUTTON_CLASS, 'text-fg')}
          >
            <Icon name="cart" />
          </button>
        )}
      </div>

      <div className={cx(DETAIL_CONTAINER_CLASS, 'flex flex-col xl:gap-6 xl:pt-6 xl:pb-16')}>
        <div className="hidden items-center justify-between gap-4 xl:flex">
          <Breadcrumb listPath={listPath} categoryName={categoryName} productName={product.name} />
          <Link
            to={listPath}
            className={cx(
              'inline-flex shrink-0 items-center gap-1.5 text-body-sm-strong text-fg2',
              TEXT_LINK_CLASS,
            )}
          >
            <Icon name="back" size={16} />
            이전 목록으로
          </Link>
        </div>

        <div className="flex flex-col xl:flex-row xl:items-start xl:gap-12">
          <ProductImage
            imageUrl={product.imageUrl}
            alt={product.name}
            className="w-full xl:w-130 xl:shrink-0"
          />
          <div className="flex min-w-0 flex-1 flex-col gap-2.5 bg-surface px-4 pt-5 pb-6 xl:gap-4 xl:p-0">
            <h1 className="text-h2 break-keep text-fg xl:text-h1">{product.name}</h1>
            <p className="text-body-sm text-sub xl:text-body">{product.unitLabel}</p>
            <p className="text-price text-fg">{formatPrice(product.price)}</p>
            <ProductFacts
              unitLabel={product.unitLabel}
              categoryText={categoryText}
              className="xl:border-y xl:border-line3 xl:py-4"
            />
            {canPurchase && (
              <div className="hidden flex-col gap-4 xl:flex">
                <div className="flex items-center gap-3">
                  <span aria-hidden="true" className="text-body-sm-strong text-fg2">
                    수량
                  </span>
                  <QtyStepper value={quantity} onChange={setQuantity} />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-body-sm text-sub">합계 (가상)</span>
                  <span className="text-h3 text-fg">{formatPrice(total)}</span>
                </div>
                <div className="flex gap-2">
                  <Button className="min-w-0 flex-1" onClick={handleAddToCart}>
                    장바구니 담기
                  </Button>
                  <Button variant="point" className="min-w-0 flex-1" onClick={handleBuyNow}>
                    바로 가상 구매
                  </Button>
                </div>
                <p className="text-caption text-cap">
                  가상 구매라 실제로 결제되거나 배송되지 않아요.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* 상품 설명. 데스크톱은 탭(98:355), 모바일은 제목 + 본문(102:1171). 구매 반응 탭은 없다(D22). */}
        <section
          aria-labelledby="detail-description-title"
          className="flex flex-col gap-2 bg-surface px-4 pt-5 pb-6 xl:gap-0 xl:p-0"
        >
          <h2 id="detail-description-title" className="text-body-strong text-fg xl:sr-only">
            상품 설명
          </h2>
          <div
            role="tablist"
            aria-label="상품 상세 정보"
            onKeyDown={handleTabKeyDown}
            className="hidden border-b border-line xl:flex"
          >
            {DETAIL_TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`detail-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={`detail-panel-${tab.id}`}
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  className={cx(
                    'px-6 py-3.5',
                    isActive
                      ? 'border-b-2 border-fg text-body-strong text-fg'
                      : 'text-body text-cap hover:text-sub',
                    FOCUS_RING,
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          <div
            id="detail-panel-description"
            role={panelRole}
            aria-labelledby={isTabListVisible ? 'detail-tab-description' : undefined}
            // 모바일에는 탭이 없어 설명을 늘 보여 준다.
            className={cx(
              'flex flex-col items-center gap-6 text-center xl:pt-10',
              activeTab !== 'description' && 'xl:hidden',
            )}
          >
            {/* ROC-329: 3:4 대표 이미지 → 큰 제목 → 소개 문단, 가운데 정렬. 위쪽 이미지와 같은 그림이고 h1에 상품명이 있어 alt는 비운다. */}
            <ProductImage
              imageUrl={product.imageUrl}
              alt=""
              ratio="portrait"
              className="w-full xl:max-w-180"
            />
            <h3 className="text-h2 break-keep text-fg xl:text-h1">{product.name}</h3>
            <p className="text-body-sm whitespace-pre-line text-fg2 xl:text-body-lg">
              {product.description}
            </p>
          </div>
          {activeTab === 'info' && (
            // Figma에 '상품 정보' 탭 내용 프레임이 없어 위의 용량·구성·분류·배송을 같은 모양으로 보여 준다.
            <div
              id="detail-panel-info"
              role={panelRole}
              aria-labelledby={isTabListVisible ? 'detail-tab-info' : undefined}
              className="hidden pt-6 xl:block"
            >
              <ProductFacts unitLabel={product.unitLabel} categoryText={categoryText} />
            </div>
          )}
        </section>
      </div>

      {canPurchase && (
        <>
          <div aria-hidden="true" className={cx(ACTION_BAR_SPACER_CLASS, 'xl:hidden')} />
          {/* 모바일 하단 고정 행동 바(102:1174). */}
          <div className="fixed inset-x-0 bottom-0 z-10 flex items-center gap-2 border-t border-line3 bg-surface px-4 py-3 xl:hidden">
            <QtyStepper value={quantity} onChange={setQuantity} />
            <Button className="min-w-0 flex-1" onClick={handleAddToCart}>
              담기
            </Button>
            <Button variant="point" className="min-w-0 flex-1" onClick={handleBuyNow}>
              바로 구매
            </Button>
          </div>
          <Toast
            open={isAddedToastOpen}
            message={CART_ADDED_MESSAGE}
            onClose={() => setIsAddedToastOpen(false)}
            placementClassName={CART_ADDED_TOAST_PLACEMENT}
          />
        </>
      )}

      {/* 주문이 끝나면 결제 모달 대신 완료 모달을 띄운다. */}
      {/* 두 모달 모두 닫힐 때 퇴장 애니메이션이 끝나기 전까지 마지막 내용을 그대로 그린다(ROC-277). */}
      <ExitPresence show={canPurchase && buyNowQuantity !== null && !completedOrder}>
        {canPurchase && buyNowQuantity !== null && !completedOrder && (
          <CheckoutModal
            open
            items={[
              {
                productId: product.id,
                productName: product.name,
                price: product.price,
                quantity: buyNowQuantity,
              },
            ]}
            onClose={() => setBuyNowQuantity(null)}
            onSubmit={(submission) =>
              onSubmitBuyNow?.({ productId: product.id, quantity: buyNowQuantity }, submission)
            }
            isSubmitting={isSubmittingBuyNow}
            submitError={buyNowError}
          />
        )}
      </ExitPresence>
      {/* 주문 완료 모달에는 가격 평가 영역이 없다. 가격 평가는 마이페이지 배송 완료 주문 카드 하단에서만 받는다(ROC-315). */}
      <ExitPresence show={canPurchase && Boolean(completedOrder)}>
        {canPurchase && completedOrder && (
          <OrderCompleteModal open order={completedOrder} onClose={handleCloseOrderComplete} />
        )}
      </ExitPresence>
    </>
  );
}

/** 불러오는 중. Figma에 없어 Skeleton으로 상세 배치(경로·이미지·이름·가격·정보 줄)를 그렸다. */
function DetailSkeleton() {
  return (
    <SkeletonGroup
      label="상품 정보를 불러오는 중"
      className={cx(DETAIL_CONTAINER_CLASS, 'flex flex-col xl:gap-6 xl:pt-6 xl:pb-16')}
    >
      <Skeleton className="hidden h-4 w-70 xl:block" />
      <div className="flex flex-col xl:flex-row xl:items-start xl:gap-12">
        <Skeleton className="aspect-square w-full rounded-md xl:w-130 xl:shrink-0" />
        <div className="flex flex-1 flex-col gap-2.5 px-4 pt-5 pb-6 xl:gap-4 xl:p-0">
          <Skeleton className="h-5 w-40 xl:h-6 xl:w-50" />
          <Skeleton className="h-3.5 w-15" />
          <Skeleton className="h-5 w-20" />
          <Skeleton className="h-3 w-full xl:h-3.5" />
          <Skeleton className="h-3 w-full xl:h-3.5" />
        </div>
      </div>
    </SkeletonGroup>
  );
}

/**
 * SCR-007 상품 상세 페이지(Figma 98:268 데스크톱, 102:1149 모바일 390). PoC 모달을 페이지로 바꿨다(D4).
 * 찜·옵션·브랜드·상품 유형 배지·구매 반응 탭은 두지 않는다(BR-014·D2·D21·D22). 가격은 고정 표시(D11).
 * 조회·product_view 이벤트(ROC-32), 담기(ROC-38)는 props와 콜백으로 연결한다.
 * 바로 구매는 가상 주문·결제 모달(SCR-009, ROC-33)을 연다. 결제 요청은 onSubmitBuyNow로 넘기고,
 * 요청 중·실패·완료 주문은 isSubmittingBuyNow·buyNowError·completedOrder로 받아 결제·완료 모달(SCR-010)에 보인다(ROC-34).
 */
export function ProductDetailPage({
  product,
  categoryName,
  categoryPath,
  listPath = ROUTES.shop.path,
  isLoading = false,
  error,
  onRetry,
  isUnavailable = false,
  canPurchase = true,
  onAddToCart,
  onBuyNow,
  onSubmitBuyNow,
  isSubmittingBuyNow = false,
  buyNowError,
  completedOrder,
  onCloseOrderComplete,
  onOpenCart,
}: ProductDetailPageProps) {
  // 탭 제목은 상품 이름. 불러오는 중·오류에는 라우트 기본 제목(상품 상세)을 쓴다.
  useDocumentTitle(isUnavailable ? '판매가 끝난 상품' : product?.name);

  if (isLoading) {
    return (
      <main data-screen-id={SCREEN_ID}>
        <h1 className="sr-only">상품 상세</h1>
        <DetailSkeleton />
      </main>
    );
  }

  if (isUnavailable) {
    return (
      <main
        data-screen-id={SCREEN_ID}
        className={cx(CONSUMER_CONTAINER_CLASS, 'pt-4 pb-6 xl:pt-8 xl:pb-18')}
      >
        {/* 데스크톱 199:2280(SCR-034 안내 카드와 같은 모양), 모바일 199:2321(카드 없이 가운데 정렬). */}
        <section className="flex flex-col items-center gap-3.5 text-center break-keep xl:gap-3 xl:rounded-md xl:border xl:border-line3 xl:bg-surface xl:px-10 xl:py-14">
          <h1 className="text-h2 text-fg xl:text-h1">판매가 끝난 상품이에요</h1>
          <p className="text-caption text-cap xl:text-body-lg xl:text-fg2">
            테스트 기간이 끝났거나 진열이 중단된 상품이에요.
            <br className="xl:hidden" /> 장보기에서 다른 신상품을 만나 보세요.
          </p>
          <Link
            to={ROUTES.shop.path}
            className={buttonClassName({ variant: 'point', className: 'w-full xl:w-auto' })}
          >
            장보기로 가기
          </Link>
        </section>
      </main>
    );
  }

  // 상품 없이 오류도 없으면(연동 실수) 기본 문구로 오류를 보여 준다.
  if (error || !product) {
    return (
      <main
        data-screen-id={SCREEN_ID}
        className={cx(CONSUMER_CONTAINER_CLASS, 'flex flex-col gap-4 pt-4 pb-6 xl:pt-8 xl:pb-16')}
      >
        <h1 className="sr-only">상품 상세</h1>
        <LoadErrorNotice error={error ?? {}} onRetry={onRetry} />
      </main>
    );
  }

  const categoryText = (categoryPath ?? (categoryName ? [categoryName] : [])).join(' > ');

  return (
    <main data-screen-id={SCREEN_ID}>
      <ProductBody
        key={product.id}
        product={product}
        categoryName={categoryName}
        categoryText={categoryText}
        listPath={listPath}
        canPurchase={canPurchase}
        onAddToCart={onAddToCart}
        onBuyNow={onBuyNow}
        onSubmitBuyNow={onSubmitBuyNow}
        isSubmittingBuyNow={isSubmittingBuyNow}
        buyNowError={buyNowError}
        completedOrder={completedOrder}
        onCloseOrderComplete={onCloseOrderComplete}
        onOpenCart={onOpenCart}
      />
    </main>
  );
}
