import type { VirtualOrder } from '../../api/virtualOrders';
import { formatPrice } from '../../components/shop/formatPrice';
import { memo, useState } from 'react';
import type { DeliveryStage } from './deliveryStatus';
import { usePrefersReducedMotion } from './deliveryScene/usePrefersReducedMotion';
import { DeliveryProgress } from './DeliveryProgress';
import { formatArrivalDate, formatOrderItemLine, formatOrderTime } from './orderFormat';
import { OrderItemRow } from './OrderItemRow';
import { OrderPriceRatings, type SubmitPriceRating } from './OrderPriceRatings';
import { useIsDeliveryProgressHidden } from './useIsDeliveryProgressHidden';
import { cx } from '../../components/ui/classNames';

/**
 * xl(1280px) 이상 카드 안 2단 격자: 왼쪽 장면 30rem(480px, 360×200 비율이라 480×267), 오른쪽 나머지 폭, 단 사이 간격 24px(gap-x-6, 목록 xl 간격과 같다).
 * ROC-293 사용자 결정(카드 안 2단, 먼저 해 보는 값)이라 바뀔 수 있으니 480은 이 상수 한 곳에서 바꾼다. Figma에는 이 2단 프레임이 없다.
 * 행: 1 머리 줄(두 단 전체), 2 제목·설명, 3 진행 막대, 4 품목 줄, 5 결제 금액 줄(남는 높이를 받아 오른쪽 단이 위에서부터 쌓인다).
 * 오른쪽 단은 minmax(0,1fr)라 긴 품목 줄이 넘치지 않는다. 배송 진행을 숨기는 카드는 이 격자를 쓰지 않고 한 단이다.
 * Tailwind가 클래스를 문자열로 찾으므로 전체 클래스 이름을 적는다.
 */
const TWO_COLUMN_CARD_CLASS =
  'xl:grid xl:grid-cols-[30rem_minmax(0,1fr)] xl:grid-rows-[auto_auto_auto_auto_1fr] xl:gap-x-6';
const HEAD_SPAN_CLASS = 'xl:col-span-full';
const ITEMS_SLOT_CLASS = 'xl:col-start-2 xl:row-start-4';
const TOTAL_SLOT_CLASS = 'xl:col-start-2 xl:row-start-5 xl:self-start';

interface OrderCardProps {
  order: VirtualOrder;
  /** 지금 가상 배송 단계. 부르는 쪽이 주문 시각과 현재 시각으로 계산해 넘긴다(deliveryStageOf). */
  stage: DeliveryStage;
  /** 시각을 고정할 때(화면 상태 미리보기·테스트) 그 시각(ms). 배송 중 지도가 이 시각에 멈춘다. */
  fixedNow?: number;
  /** 내려간 상품 줄을 눌렀을 때(배송 완료 모습). 이동하지 않고 안내를 띄우는 것은 부르는 쪽이 한다. memo가 풀리지 않게 안정된 함수를 넘긴다. */
  onUnavailableProduct?: () => void;
  /** 배송 완료 카드 하단에서 가격 평가를 저장하는 일(ROC-315). memo가 풀리지 않게 안정된 함수를 넘긴다. */
  onSubmitPriceRating?: SubmitPriceRating;
  /**
   * true면 xl 이상에서도 2단 격자·데스크톱 표기(연도·"(가상)") 대신 모바일 한 단 모양으로 그린다.
   * 폭이 좁은 장식 카드(랜딩 이용 방법 03)가 데스크톱 너비에서도 모바일 카드와 같아야 할 때만 쓴다. 기본은 화면 너비를 따른다.
   */
  singleColumn?: boolean;
}

/** 내려간 상품 안내를 받는 쪽이 없을 때(단위 테스트·미리보기) 쓰는 빈 함수. */
function ignoreUnavailableProduct() {}

/** 가격 평가 저장을 받는 쪽이 없을 때(단위 테스트·미리보기) 쓰는 함수. 저장된 것으로 다룬다. */
function acceptPriceRating() {
  return Promise.resolve();
}

/**
 * 주문 카드(Figma Order Card 세트 747:1133, 배송 완료 모습은 Order Card · 배송 완료 753:274).
 * 주문 당시 상품명·가격·수량(FR-049)을 카드 안 품목으로 보여 준다. 별도 상세 화면은 없다.
 * 머리 줄(주문번호·날짜·결제 수단)과 품목 줄 사이에 가상 배송 진행(단계별 장면 + 문구 + 진행 막대)을 둔다(공통 ADR-051, ROC-293).
 * 데스크톱(xl 이상)은 왼쪽 장면, 오른쪽 제목·설명·진행 막대·품목 줄·결제 금액 줄의 2단이다(TWO_COLUMN_CARD_CLASS). 문서 순서는 그대로다.
 * 도착한 주문은 배송 진행 영역을 치우고 배송 완료 모습이다(공통 ADR-071, ROC-296): "배송 완료"(status/ok)와 도착 날짜,
 * 상품마다 한 줄(OrderItemRow: 이미지·이름·개당 가격 × 수량·소계), 결제 금액 줄은 목록 아래 그대로다. 글자 품목 줄은 이 목록으로 합쳐진다.
 * 배송 완료 카드의 맨 아래(결제 금액 줄 아래, 구분선 아래)에는 아직 가격 평가하지 않은 테스트 상품마다 가격 평가 묶음(상품 이름 + 답 3개)을 가로로 나열한다(OrderPriceRatings, ROC-315). 카드 폭을 넘으면 그 영역에만 가로 스크롤이 생긴다.
 * 물을 상품이 없으면 아무것도 붙이지 않는다. 배송 중인 카드에는 붙이지 않는다.
 * 처음 그릴 때 이미 도착한 주문은 곧바로 배송 완료 모습이고, 화면을 연 채 도착한 주문은 도착 장면을 2초 보인 뒤 바뀐다(useIsDeliveryProgressHidden).
 * 연 채 바뀔 때만 배송 완료 모습이 부드럽게 나타난다(동작 줄이기 설정이면 애니메이션 없이 바뀐다).
 * 단계 전환 때 단계가 바뀐 카드만 다시 그려지게 memo로 감싼다(order 객체·stage·fixedNow가 같으면 건너뜀).
 * 배송 중 지도의 트럭은 장면 안에서만 움직이므로 카드를 다시 그리지 않는다.
 * 주문 시각과 결제 수단은 모바일에서 연도와 "(가상)"을 뺀다(Figma 108:1396 "10.28 14:22 · 새벽카드").
 * payLabel이 없으면 결제 수단 부분을 통째로 뺀다.
 */
export const OrderCard = memo(function OrderCard({
  order,
  stage,
  fixedNow,
  onUnavailableProduct = ignoreUnavailableProduct,
  onSubmitPriceRating = acceptPriceRating,
  singleColumn = false,
}: OrderCardProps) {
  const time = formatOrderTime(order.createdAt);
  const isProgressHidden = useIsDeliveryProgressHidden(stage);
  // 처음 그릴 때 이미 배송 완료였으면 나타나는 애니메이션 없이 곧바로 보인다(과정을 재생하지 않는다).
  const [wasProgressHiddenAtFirstRender] = useState(isProgressHidden);
  const isReducedMotion = usePrefersReducedMotion();
  const arrival = isProgressHidden ? formatArrivalDate(order.createdAt) : null;
  const isTwoColumn = !isProgressHidden && !singleColumn;
  // 데스크톱 전용 표기(연도·"(가상)")를 숨기는 클래스. singleColumn은 어느 너비에서나 모바일 표기다.
  const desktopOnlyClass = singleColumn ? 'hidden' : 'max-xl:hidden';

  return (
    <article
      className={cx(
        'flex flex-col gap-3 rounded-md border border-line bg-surface p-4',
        isTwoColumn && TWO_COLUMN_CARD_CLASS,
      )}
    >
      <div className={cx('flex flex-wrap items-center gap-x-2', isTwoColumn && HEAD_SPAN_CLASS)}>
        {/* tabIndex -1: 가격 평가 묶음이 사라질 때 포커스를 돌려받는 자리(OrderPriceRatings). 탭 순서에는 들지 않는다. */}
        <h3 tabIndex={-1} className="text-body-strong whitespace-nowrap text-fg">
          주문번호 {order.orderNo}
        </h3>
        <p className="min-w-px flex-1 text-right text-caption text-cap">
          <time dateTime={order.createdAt}>
            <span className={desktopOnlyClass}>{time.year}</span>
            {time.rest}
          </time>
          {order.payLabel && (
            <>
              {' · '}
              {order.payLabel}
              <span className={desktopOnlyClass}>{' (가상)'}</span>
            </>
          )}
        </p>
      </div>
      {!isProgressHidden && (
        <DeliveryProgress
          stage={stage}
          createdAt={order.createdAt}
          fixedNow={fixedNow}
          singleColumn={singleColumn}
        />
      )}
      {isProgressHidden ? (
        <div
          data-testid="delivered-block"
          className={cx(
            'flex flex-col gap-3',
            !wasProgressHiddenAtFirstRender &&
              !isReducedMotion &&
              'motion-safe:animate-delivered-in',
          )}
        >
          <p className="flex items-center gap-2">
            <span className="text-panel text-ok">배송 완료</span>
            {arrival && (
              <time dateTime={arrival.dateTime} className="text-body-sm text-sub">
                <span className="max-xl:hidden">{arrival.year}</span>
                {arrival.rest} 도착
              </time>
            )}
          </p>
          <ul aria-label="주문 상품">
            {order.items.map((item) => (
              <OrderItemRow key={item.productId} item={item} onUnavailable={onUnavailableProduct} />
            ))}
          </ul>
        </div>
      ) : (
        <ul
          className={cx(
            'text-body-sm text-fg2 min-w-0 break-words',
            isTwoColumn && ITEMS_SLOT_CLASS,
          )}
        >
          {order.items.map((item) => (
            <li key={item.productId}>{formatOrderItemLine(item)}</li>
          ))}
        </ul>
      )}
      <div
        className={cx('flex items-center justify-between gap-3', isTwoColumn && TOTAL_SLOT_CLASS)}
      >
        <p className="text-body-sm text-sub">결제 금액 (가상) · 실제 지출 0원</p>
        <p className="text-body-strong text-fg">{formatPrice(order.totalAmount)}</p>
      </div>
      {isProgressHidden && <OrderPriceRatings order={order} onSubmit={onSubmitPriceRating} />}
    </article>
  );
});
