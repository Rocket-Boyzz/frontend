import { useEffect, useId, useRef } from 'react';
import { Link } from 'react-router';
import { ROUTES } from '../../routes/paths';
import { Receipt } from '../checkout/Receipt';
import type { CheckoutItem } from '../checkout/checkoutTypes';
import { formatPrice } from '../shop/formatPrice';
import { ProductImage } from '../shop/ProductImage';
import { Button, buttonClassName, ExitPresence, Icon, ModalFrame, QtyStepper } from '../ui';
import { cx, FOCUS_RING, ICON_BUTTON_CLASS, PANEL_EDGE_CLASS } from '../ui/classNames';
import type { CartItem } from './cartTypes';

const SCREEN_ID = 'SCR-008';

/** Figma Cart Item(94:143)·Qty Stepper(93:189) 설명: 수량을 0으로 줄이면 행을 지운다. */
const REMOVE_QUANTITY = 0;

/** 상품을 뺀 버튼의 종류. 뺀 뒤 포커스가 같은 종류의 다음 버튼으로 가게 한다(키보드 연속 삭제). */
type RemovalSource = 'delete' | 'quantity';

export interface CartModalProps {
  /** true일 때만 그린다. */
  open: boolean;
  /** 담은 상품. 비어 있으면 빈 장바구니(100:442)를 보여 준다. */
  items: readonly CartItem[];
  /** 닫기 버튼·Esc·딤 클릭·'장보기로 가기'. 모달을 연 화면으로 돌아간다. */
  onClose: () => void;
  /** 수량 늘리기·줄이기(1~99, QTY_STEPPER_MAX). 0이 되는 줄이기는 onRemove로 간다. */
  onChangeQuantity?: (productId: string, quantity: number) => void;
  /** 상품 빼기: 수량 1에서 줄이기(장바구니에서 빼기)와 행의 삭제 버튼(수량 무관, ROC-264). */
  onRemove?: (productId: string) => void;
  /** '가상 결제하기'. 담은 상품 전체를 넘긴다. 결제 모달(CheckoutModal)의 items로 그대로 쓸 수 있다(ROC-40). */
  onCheckout?: (items: readonly CheckoutItem[]) => void;
  /** 빈 장바구니의 '장보기로 가기'가 가는 주소. 기본은 장보기(SCR-006). */
  shopPath?: string;
}

/**
 * SCR-008 장바구니 모달(Figma 데스크톱 100:320·빈 장바구니 100:442, 모바일 390 전체 화면 시트 103:1109).
 * 담은 상품(수량 조절·빼기) → 금액 요약(실제 지출 0원) → 가상 결제 순서다.
 * 데스크톱(1280px 이상)은 가운데 상자, 그보다 좁으면 화면 전체를 덮는 시트이고 결제 버튼이 아래에 고정된다(결제 모달 ADR).
 */
export function CartModal(props: CartModalProps) {
  return <ExitPresence show={props.open}>{props.open && <CartDialog {...props} />}</ExitPresence>;
}

function CartDialog({
  items,
  onClose,
  onChangeQuantity,
  onRemove,
  onCheckout,
  shopPath = ROUTES.shop.path,
}: CartModalProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const shopLinkRef = useRef<HTMLAnchorElement>(null);
  const previousItemsRef = useRef(items);
  // 어떤 버튼으로 뺐는지. 뺀 버튼이 행과 함께 사라지므로 누른 때 적어 두고, 같은 종류의 버튼으로 포커스를 옮긴다.
  const removedByRef = useRef<RemovalSource>('quantity');
  const totalAmount = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const isEmpty = items.length === 0;

  useEffect(() => {
    const previousItems = previousItemsRef.current;
    previousItemsRef.current = items;
    // 부모가 상품을 지운 다음 렌더에서 옮긴다. onRemove를 부른 시점에는 아직 행이 남아 있다.
    const removedIndex = findRemovedIndex(previousItems, items);
    if (removedIndex === -1) return;
    const panel = panelRef.current;
    // 누른 빼기 버튼이 행과 함께 사라지면 포커스가 body로 빠진다(NFR-012). 포커스가 모달 안에 남아 있으면 그대로 둔다.
    if (!panel || panel.contains(document.activeElement)) return;
    if (items.length === 0) {
      shopLinkRef.current?.focus();
      return;
    }
    // 같은 자리에 온 다음 상품, 마지막 상품을 뺐으면 이전 상품의 버튼. 삭제 버튼으로 뺐으면 삭제 버튼, 수량 −로 뺐으면 수량 묶음 첫 버튼.
    const targetItem = items[Math.min(removedIndex, items.length - 1)];
    const targetSelector =
      removedByRef.current === 'delete'
        ? '[data-cart-delete]'
        : '[role="group"] button:not([aria-disabled="true"])';
    panel
      .querySelector<HTMLElement>(
        `[data-product-id="${CSS.escape(targetItem.productId)}"] ${targetSelector}`,
      )
      ?.focus();
  }, [items]);

  function handleQuantityChange(productId: string, quantity: number) {
    if (quantity <= REMOVE_QUANTITY) {
      removedByRef.current = 'quantity';
      onRemove?.(productId);
      return;
    }
    onChangeQuantity?.(productId, quantity);
  }

  return (
    <ModalFrame onClose={onClose} labelledBy={titleId} paddingClassName="p-0 xl:p-4">
      <div
        ref={panelRef}
        data-screen-id={SCREEN_ID}
        className={cx(
          'flex h-full w-full flex-col bg-surface xl:h-auto xl:max-h-full xl:w-120 xl:gap-4 xl:overflow-y-auto xl:overscroll-contain xl:rounded-md xl:p-6 xl:shadow-modal',
          PANEL_EDGE_CLASS,
        )}
      >
        {/* 머리: 모바일 시트(103:1110)는 아래 테두리·H3, 데스크톱(100:369)은 H2. */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line3 px-4 pt-4 pb-3 xl:border-b-0 xl:p-0">
          <h2 id={titleId} className="text-h3 text-fg xl:text-h2">
            장바구니
          </h2>
          {/* 닫기 아이콘은 Icon/Close(92:83) 24px·text/primary(장바구니 100:371·103:1112, 결제 100:551·103:1178, 주문 완료 103:1228, 카테고리 187:2162). 누르는 영역은 ICON_BUTTON_CLASS가 아이콘 크기 + 8px(32×32)로 넓힌다. */}
          <button
            type="button"
            aria-label="닫기"
            onClick={onClose}
            className={cx(ICON_BUTTON_CLASS, 'text-fg')}
          >
            <Icon name="close" />
          </button>
        </div>

        {/* 본문: 모바일은 머리·아래 고정 영역 사이에서 스크롤한다(103:1114). 데스크톱은 상자 전체가 스크롤한다. */}
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain p-4 xl:flex-none xl:overflow-visible xl:p-0">
          {isEmpty ? (
            // 빈 장바구니(100:495). 모바일 프레임은 없어 데스크톱과 같은 모양을 쓴다.
            <div className="flex flex-col items-center gap-2 py-8 text-center break-keep">
              <p className="text-h3 text-fg">장바구니가 비어 있습니다.</p>
              <p className="text-body text-sub">마음에 드는 상품을 담아 보세요.</p>
            </div>
          ) : (
            <>
              <ul className="flex flex-col">
                {items.map((item) => (
                  <CartItemRow
                    key={item.productId}
                    item={item}
                    onQuantityChange={(quantity) => handleQuantityChange(item.productId, quantity)}
                    onDelete={() => {
                      removedByRef.current = 'delete';
                      onRemove?.(item.productId);
                    }}
                  />
                ))}
              </ul>
              <Receipt amount={totalAmount} />
            </>
          )}
        </div>

        {/* 실행: 모바일은 아래 고정(103:1115), 데스크톱은 본문 아래 16px 간격으로 이어진다. */}
        <div className="flex shrink-0 flex-col gap-4 border-t border-line3 px-4 pt-3 pb-5 xl:border-t-0 xl:p-0">
          {isEmpty ? (
            // 페이지 이동이라 링크다(Figma Button Primary L 100:498 모양).
            <Link
              ref={shopLinkRef}
              to={shopPath}
              onClick={onClose}
              className={buttonClassName({ variant: 'primary', className: 'w-full' })}
            >
              장보기로 가기
            </Link>
          ) : (
            <>
              <Button variant="point" className="w-full" onClick={() => onCheckout?.(items)}>
                {formatPrice(totalAmount)} 가상 결제하기
              </Button>
              {/* 데스크톱(100:441)에만 있는 안내. 모바일 시트(103:1109)에는 없다. */}
              <p className="hidden text-caption text-cap xl:block">
                수량을 0으로 줄이면 장바구니에서 빠져요. 장바구니는 이 기기에만 저장돼요.
              </p>
            </>
          )}
        </div>
      </div>
    </ModalFrame>
  );
}

/** 이전 목록에 있다가 지금 목록에서 빠진 첫 상품의 이전 위치. 빠진 상품이 없으면 -1. */
function findRemovedIndex(previousItems: readonly CartItem[], items: readonly CartItem[]): number {
  const currentIds = new Set(items.map((item) => item.productId));
  return previousItems.findIndex((item) => !currentIds.has(item.productId));
}

/**
 * 장바구니 상품 행(Figma Cart Item 94:143): 썸네일 64 + 두 단 body(간격 8).
 * 윗단(top)은 이름·단가가 남은 폭을 채우고 오른쪽에 삭제 버튼 40×40, 아랫단(bottom)은 수량 조절과 금액(너비 72, 오른쪽 맞춤)이 양끝에 선다.
 */
function CartItemRow({
  item,
  onQuantityChange,
  onDelete,
}: {
  item: CartItem;
  onQuantityChange: (quantity: number) => void;
  onDelete: () => void;
}) {
  return (
    <li
      data-product-id={item.productId}
      className="flex items-start gap-3 border-b border-line3 py-3"
    >
      <ProductImage imageUrl={item.imageUrl} alt="" size="S" className="w-16 shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-start gap-2">
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            {/* Figma 103:1109는 상품명을 글자 단위로도 줄바꿈한다("버터꿀 감자 / 칩"). break-keep을 주면 달라져 쓰지 않는다. */}
            <p className="text-body text-fg">{item.productName}</p>
            <p className="text-caption text-cap">{formatPrice(item.price)}</p>
          </div>
          {/* 수량과 관계없이 상품을 통째로 뺀다. 수량 1에서 줄이기로 빼는 것과 같은 onRemove를 쓴다. hover는 흰 바탕 조작 요소 규칙(bg/sunken). */}
          <button
            type="button"
            data-cart-delete=""
            aria-label={`${item.productName} 장바구니에서 삭제`}
            onClick={onDelete}
            className={cx(
              'flex size-10 shrink-0 items-center justify-center rounded-xs text-sub hover:bg-sunk',
              FOCUS_RING,
            )}
          >
            <Icon name="trash" />
          </button>
        </div>
        <div className="flex items-center justify-between">
          <QtyStepper
            value={item.quantity}
            onChange={onQuantityChange}
            label={`${item.productName} 수량`}
            // 1에서 줄이면 0이 되어 행이 빠진다. 그때 버튼 이름으로 빠진다는 것을 알린다.
            decreaseLabel={
              item.quantity === 1
                ? `${item.productName} 장바구니에서 빼기`
                : `${item.productName} 수량 줄이기`
            }
            min={REMOVE_QUANTITY}
          />
          <p className="w-18 shrink-0 text-right text-body-strong text-fg">
            {formatPrice(item.price * item.quantity)}
          </p>
        </div>
      </div>
    </li>
  );
}
