import { useId, useState } from 'react';
import { Link } from 'react-router';
import { ROUTES } from '../../routes/paths';
import { formatPrice } from '../shop/formatPrice';
import { Button, buttonClassName, ExitPresence, Icon, ModalFrame } from '../ui';
import { cx, ICON_BUTTON_CLASS, PANEL_EDGE_CLASS } from '../ui/classNames';
import type { CompletedOrder, PriceRating, PriceRatingItem } from './checkoutTypes';
import { PriceRatingCard } from './PriceRatingCard';

const SCREEN_ID = 'SCR-010';

/** 가상 주문이라 실제로 나간 돈은 늘 0원이다(BR-001). */
const ZERO_AMOUNT = 0;

export interface OrderCompleteModalProps {
  /** true일 때만 그린다. 닫으면 가격 평가 선택 상태가 초기화된다. */
  open: boolean;
  /** POST /virtual-orders 응답의 orderNo·payLabel·totalAmount. */
  order: CompletedOrder;
  /** 가격 평가를 물을 상품(테스트 상품만). 비어 있으면 가격 평가 영역을 두지 않는다. */
  priceRatingItems?: readonly PriceRatingItem[];
  /** 처음 답(상품 id → 답). 화면 상태 미리보기(Figma 100:1165 '응답 완료')에 쓴다. */
  initialPriceRatings?: Readonly<Partial<Record<string, PriceRating>>>;
  /** 가격 평가를 고르거나 바꿀 때. 저장·전송 위치가 정해지지 않아 화면은 값만 넘긴다(FR-028 Should). */
  onPriceRatingChange?: (productId: string, rating: PriceRating) => void;
  /** '쇼핑 계속하기'·모바일 닫기·Esc·딤 클릭. 모달을 연 화면으로 돌아간다. */
  onClose: () => void;
  /** '주문 내역 보기'가 가는 주소. 기본은 주문 내역이 있는 마이페이지(SCR-011). */
  orderHistoryPath?: string;
}

/**
 * SCR-010 가상 주문 완료 모달(Figma 데스크톱 100:1165, 모바일 390 전체 화면 시트 103:1225).
 * 실제로 결제·배송되지 않는다는 안내와 주문 결과, 가격 평가(선택)를 보여 준다(요구사항 §8).
 * 데스크톱은 닫기 버튼 없이 '쇼핑 계속하기'로 닫고, 모바일 시트는 머리에 닫기 버튼이 있다(Figma 그대로).
 */
export function OrderCompleteModal(props: OrderCompleteModalProps) {
  return (
    <ExitPresence show={props.open}>
      {props.open && <OrderCompleteDialog {...props} />}
    </ExitPresence>
  );
}

function OrderCompleteDialog({
  order,
  priceRatingItems = [],
  initialPriceRatings = {},
  onPriceRatingChange,
  onClose,
  orderHistoryPath = ROUTES.myPage.path,
}: OrderCompleteModalProps) {
  const titleId = useId();
  const descriptionId = useId();
  const [priceRatings, setPriceRatings] =
    useState<Readonly<Partial<Record<string, PriceRating>>>>(initialPriceRatings);

  function handlePriceRatingChange(productId: string, rating: PriceRating) {
    setPriceRatings((current) => ({ ...current, [productId]: rating }));
    onPriceRatingChange?.(productId, rating);
  }

  return (
    <ModalFrame
      onClose={onClose}
      labelledBy={titleId}
      describedBy={descriptionId}
      paddingClassName="p-0 xl:p-4"
    >
      <div
        data-screen-id={SCREEN_ID}
        className={cx(
          'flex h-full w-full flex-col bg-surface xl:h-auto xl:max-h-full xl:w-120 xl:overflow-y-auto xl:overscroll-contain xl:rounded-md xl:shadow-modal',
          PANEL_EDGE_CLASS,
        )}
      >
        {/* 모바일 시트 머리(103:1226). 데스크톱(100:1213)에는 없다. */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line3 px-4 pt-4 pb-3 xl:hidden">
          <p className="text-h3 text-fg">주문 완료</p>
          <button
            type="button"
            aria-label="닫기"
            onClick={onClose}
            className={cx(ICON_BUTTON_CLASS, 'text-fg')}
          >
            <Icon name="close" />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain p-4 xl:flex-none xl:overflow-visible xl:px-6 xl:pt-6 xl:pb-0">
          {/* 완료 안내. 데스크톱(100:1214)은 위 8px·체크 원·간격 6, 모바일(103:1232)은 체크 원 없이 간격 4. */}
          <div className="flex flex-col items-center gap-1 text-center break-keep xl:gap-1.5 xl:pt-2">
            <span
              aria-hidden="true"
              className="hidden size-12 items-center justify-center rounded-full bg-ok-tint text-ok xl:flex"
            >
              <Icon name="check" />
            </span>
            <h2 id={titleId} className="text-h2 text-fg">
              가상 주문이 완료됐어요
            </h2>
            <p id={descriptionId} className="text-body-sm text-sub">
              실제로 결제되거나 배송되지 않아요.
            </p>
          </div>

          {/*
            주문 결과. 모바일(103:1235)은 안쪽 여백 14·줄 간격 6이다.
            결제 수단 줄은 Figma 모바일 프레임에는 없지만, 완료 화면에 카드 이름을 보이기로 한 결정(Guide D23)에 따라 모든 너비에서 보인다.
          */}
          <dl className="flex flex-col gap-1.5 rounded-md bg-sunk p-3.5 xl:gap-2 xl:p-4">
            <div className="flex items-start justify-between gap-3 text-body-sm">
              <dt className="text-sub">주문번호</dt>
              <dd className="text-fg">{order.orderNo}</dd>
            </div>
            {order.payLabel && (
              <div className="flex items-start justify-between gap-3 text-body-sm">
                <dt className="text-sub">결제 수단</dt>
                <dd className="text-fg">{order.payLabel} (가상)</dd>
              </div>
            )}
            <div className="flex items-start justify-between gap-3 text-body-strong text-fg">
              <dt>결제 금액 (가상)</dt>
              <dd>{formatPrice(order.totalAmount)}</dd>
            </div>
            <div className="flex items-start justify-between gap-3 text-body-strong">
              <dt className="text-fg">실제로 나간 돈</dt>
              <dd className="text-ok">{formatPrice(ZERO_AMOUNT)}</dd>
            </div>
          </dl>

          {priceRatingItems.length > 0 && (
            // 데스크톱(100:1232)은 제목·카드·안내 사이 8, 모바일(103:1230)은 본문 간격 16을 그대로 쓴다.
            <section aria-labelledby={`${titleId}-rating`} className="flex flex-col gap-4 xl:gap-2">
              <h3 id={`${titleId}-rating`} className="text-body-strong text-fg">
                가격 평가<span className="xl:hidden"> (선택)</span>
              </h3>
              {priceRatingItems.map((item) => (
                <PriceRatingCard
                  key={item.productId}
                  item={item}
                  value={priceRatings[item.productId] ?? null}
                  onChange={(rating) => handlePriceRatingChange(item.productId, rating)}
                />
              ))}
              <p className="hidden text-caption text-cap xl:block">
                가격 평가는 일부 상품만 물어봐요.
              </p>
            </section>
          )}
        </div>

        {/* 행동. 모바일은 아래 고정(103:1231), 데스크톱(100:1260)은 본문 아래 16px 간격. */}
        <div className="flex shrink-0 gap-2 border-t border-line3 px-4 pt-3 pb-5 xl:border-t-0 xl:px-6 xl:pt-4 xl:pb-6">
          <Button className="min-w-0 flex-1" onClick={onClose}>
            쇼핑 계속하기
          </Button>
          <Link
            to={orderHistoryPath}
            className={buttonClassName({ variant: 'primary', className: 'min-w-0 flex-1' })}
          >
            주문 내역<span className="hidden xl:inline"> 보기</span>
          </Link>
        </div>
      </div>
    </ModalFrame>
  );
}
