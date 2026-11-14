import type { ReactNode } from 'react';
import productKimchi from '../../assets/landing/product-kimchi.jpg';
import productNoodle from '../../assets/landing/product-noodle.jpg';
import productSnack from '../../assets/landing/product-snack.jpg';
import { SocialButton } from '../../components/auth/SocialButton';
import { ProductCard } from '../../components/shop/ProductCard';
import type { ProductSummary } from '../../components/shop/productTypes';
import { ToastBubble } from '../../components/ui';
import { cx } from '../../components/ui/classNames';
import type { VirtualOrder } from '../../api/virtualOrders';
import { OrderCard } from '../my/OrderCard';
import { ScaledDecor } from './ScaledDecor';
import { useSeen } from './useSeen';

/*
 * 이용 방법 3장면(Figma how 906:6133, 모바일 906:6648)의 장면 하나. 연보라(01)·살구(02)·연초록(03) 바탕에 왼쪽 글, 오른쪽 화면 조각이다.
 * 화면 조각(소셜 로그인 버튼·상품 카드·주문 카드)은 기존 컴포넌트를 Figma가 줄인 배율로 놓은 장식이다(ScaledDecor).
 * 글 길이가 모바일에서 달라지는 곳은 모바일에서 감춘 줄을 둔다.
 * 장면 안의 작은 등장 모션(ROC-334)은 02 장면에만 있다(Figma). 장면이 60% 이상 보이면(data-seen) 한 번 재생한다. 01·03 장면에는 Figma 모션이 없다.
 */

interface PanelFrameProps {
  number: string;
  tintClassName: string;
  title: ReactNode;
  description: ReactNode;
  children: ReactNode;
}

/** 장면 틀. 데스크톱 1000×520, 모바일 310×440. 글은 왼쪽 위에서 번호·제목·설명 순이다. */
function PanelFrame({ number, tintClassName, title, description, children }: PanelFrameProps) {
  const [ref, isSeen] = useSeen<HTMLLIElement>(0.6);

  return (
    <li
      ref={ref}
      data-seen={isSeen}
      data-panel={number}
      className={cx(
        'relative h-110 w-77.5 shrink-0 snap-start overflow-hidden xl:h-130 xl:w-250',
        tintClassName,
      )}
    >
      <div className="absolute top-6 left-6 flex flex-col items-start gap-2 whitespace-nowrap text-fg xl:top-14 xl:left-14 xl:gap-4">
        <p className="text-headline-xl leading-none xl:text-black-120">{number}</p>
        <h3 className="text-black-20 xl:text-black-36">{title}</h3>
        <p className="text-body-sm text-fg2 xl:text-copy-lg">{description}</p>
      </div>
      {children}
    </li>
  );
}

/** 연령대 타일(Figma Select Tile 177:127 장식). 120×64, 고른 타일은 연보라 바탕에 보라 2px 테두리. */
function AgeTile({ label, isSelected }: { label: string; isSelected: boolean }) {
  return (
    <span
      className={cx(
        'flex h-16 w-30 items-center justify-center rounded-xl text-body-strong',
        isSelected
          ? 'border-2 border-primary bg-tint text-primary-ink'
          : 'border border-line bg-surface text-fg',
      )}
    >
      {label}
    </span>
  );
}

/**
 * 장면 01. 데스크톱은 흰 카드 안에 소셜 로그인 버튼 3개와 연령대 타일 3개(20대 선택), 모바일은 카드 없이 버튼 3개만(0.7278배)이다.
 */
export function SignInPanel() {
  return (
    <PanelFrame
      number="01"
      tintClassName="bg-tint"
      title={
        <>
          로그인하고
          <br />
          연령대·성별만 골라요
        </>
      }
      description={
        <>
          <span className="max-xl:hidden">
            카카오·네이버·Google 계정으로 바로.
            <br />
          </span>
          이름·연락처는 받지 않아요.
        </>
      }
    >
      <ScaledDecor className="top-61 left-6 w-90 [--s:0.7278] xl:top-23 xl:left-128 xl:w-108 xl:[--s:1]">
        <div className="flex flex-col gap-2.5 xl:bg-surface xl:p-7">
          {/* 카드는 연령대 타일 3개(120×3 + 간격 8×2 = 376)에 맞춰 432이고, 소셜 버튼은 카드 안에서 360이다. */}
          <div className="flex w-90 flex-col gap-2.5">
            <SocialButton provider="kakao" />
            <SocialButton provider="naver" />
            <SocialButton provider="google" />
          </div>
          <div className="flex flex-col gap-2.5 max-xl:hidden">
            <p className="text-body-strong text-fg">연령대</p>
            <div className="flex gap-2">
              <AgeTile label="20대" isSelected />
              <AgeTile label="30대" isSelected={false} />
              <AgeTile label="40대" isSelected={false} />
            </div>
          </div>
        </div>
      </ScaledDecor>
    </PanelFrame>
  );
}

const SHOWCASE_PRODUCTS: readonly ProductSummary[] = [
  {
    id: 'landing-snack',
    name: '감자칩 스낵 박스',
    price: 9900,
    unitLabel: ' ',
    imageUrl: productSnack,
    categoryId: 0,
  },
  {
    id: 'landing-noodle',
    name: '반숙란 트러플 라면',
    price: 4800,
    unitLabel: ' ',
    imageUrl: productNoodle,
    categoryId: 0,
  },
  {
    id: 'landing-kimchi',
    name: '김치찌개 밀키트',
    price: 18000,
    unitLabel: ' ',
    imageUrl: productKimchi,
    categoryId: 0,
  },
];

/** 아이디어(출시 전) 상품으로 보이는 가운데 카드. 살구색 테두리와 "아이디어 상품" 표시가 붙는다(Figma idea ring·badge). */
const IDEA_PRODUCT_ID = 'landing-noodle';

/**
 * 장면 02. 상품 카드 3장(0.92배, 모바일 0.4755배) 가운데에 아이디어 상품 표시, 데스크톱은 오른쪽에 "장바구니에 담았어요" 토스트.
 * 카드 사이는 실제 카드 간격 16이다. 모바일 프레임에는 토스트가 없다.
 * 모션: 장면이 보이면 아이디어 상품 테두리(500ms)·표시(600ms, 튕기며 커짐)·토스트(1000ms, 위에서 내려옴)가 차례로 나타난다. Figma는 장면이 도착한 시각(02 도착 + 200·300·700ms)
 * 기준인데, 장면이 60% 보일 때 시작하므로 넘기는 시간의 남은 몫(약 300ms)만큼 더해 같은 시점에 나타나게 했다.
 */
export function BrowsePanel() {
  return (
    <PanelFrame
      number="02"
      tintClassName="bg-apricot-50"
      title={
        <>
          마음껏 구경하고
          <br className="max-xl:hidden" />
          <span className="xl:hidden"> </span>담아요
        </>
      }
      description={
        <>
          <span className="xl:hidden">
            기존 상품 사이에
            <br />
            아이디어 상품이 섞여 있어요.
          </span>
          <span className="max-xl:hidden">
            익숙한 상품들 사이에
            <br />
            출시 전 아이디어 상품이 섞여 있어요.
          </span>
        </>
      }
    >
      <ScaledDecor className="top-74.5 left-6 w-137.75 [--s:0.4755] xl:top-41.5 xl:left-109.25 xl:[--s:0.92]">
        <div className="flex gap-4">
          {SHOWCASE_PRODUCTS.map((product) => (
            <div key={product.id} className="relative w-43.25 shrink-0">
              <ProductCard product={product} compact />
              {product.id === IDEA_PRODUCT_ID && (
                <>
                  <span
                    data-idea-ring=""
                    className="seen-run pointer-events-none absolute -top-1.5 -left-1.5 size-46.25 rounded-tile border-4 border-point motion-safe:animate-idea-ring-in"
                  />
                  <span
                    data-idea-badge=""
                    className="seen-run absolute top-2 left-2 bg-point px-2 py-1 text-label-md text-fg motion-safe:animate-idea-badge-in"
                  >
                    아이디어 상품
                  </span>
                </>
              )}
            </div>
          ))}
        </div>
      </ScaledDecor>
      <div
        aria-hidden="true"
        className="seen-run absolute top-25.25 left-190.5 max-xl:hidden motion-safe:animate-toast-in"
      >
        <ToastBubble message="장바구니에 담았어요" showIcon animated={false} />
      </div>
    </PanelFrame>
  );
}

/** 주문 카드에 쓰는 예시 주문. 가상 배송이 "배송 중"으로 멈춘 모습이다. 상품·금액은 모두 예시다. */
const EXAMPLE_ORDER: VirtualOrder = {
  id: 'landing-example-order',
  orderNo: '20261113-000217',
  purchasePath: 'cart',
  totalAmount: 40700,
  payLabel: '가상 결제',
  // 2026-11-13 02:17 KST
  createdAt: '2026-11-12T17:17:00Z',
  items: [
    {
      productId: 'landing-snack',
      productName: '감자칩 스낵 박스',
      presentedPrice: 9900,
      quantity: 1,
      imageUrl: null,
      productStatus: 'listed',
      productType: 'existing',
      priceRating: null,
    },
    {
      productId: 'landing-icecream',
      productName: '딸기 아이스크림 컵',
      presentedPrice: 12800,
      quantity: 1,
      imageUrl: null,
      productStatus: 'listed',
      productType: 'existing',
      priceRating: null,
    },
    {
      productId: 'landing-milk',
      productName: '우유 2L 묶음',
      presentedPrice: 18000,
      quantity: 1,
      imageUrl: null,
      productStatus: 'listed',
      productType: 'existing',
      priceRating: null,
    },
  ],
};

/** 가상 배송 "배송 중" 장면이 멈추는 시각: 주문 후 10.5초(배송 중 시작)에서 막 넘긴 때. 지도 트럭과 "약 4초 뒤 도착"이 이 시각 기준이다. */
const EXAMPLE_ORDER_NOW_MS = Date.parse(EXAMPLE_ORDER.createdAt) + 10_500;

/**
 * 장면 03. 주문 카드(배송 중)를 데스크톱은 0.98배로, 모바일은 0.54배로 놓는다. 카드는 어느 너비에서나 모바일 한 단 모양이다.
 * 모바일 패널은 높이 440이고 글(번호·제목·설명)이 위 24~168을 차지한다. 카드(원래 358×441)가 글을 덮거나 패널 아래에서 잘리지 않도록
 * 설명 아래 16px(top 184)에서 시작해 아래 여백 16px 이상(카드 높이 238, 끝 422)이 남는 0.54배로 줄였다(2026-11-14 사용자 결정, Figma 모바일 프레임의 0.7318배·top 103은 글을 덮어서 따르지 않는다).
 */
export function OrderPanel() {
  return (
    <PanelFrame
      number="03"
      tintClassName="bg-ok-tint"
      title={
        <>
          0원으로 결제하고
          <br />
          배송까지 구경해요
        </>
      }
      description={
        <>
          <span className="xl:hidden">결제해도 돈은 안 나가요.</span>
          <span className="max-xl:hidden">
            결제 버튼까지 눌러도 돈은 안 나가요.
            <br />
            가상 배송이 도착하는 과정도 볼 수 있어요.
          </span>
        </>
      }
    >
      <ScaledDecor className="top-46 left-6 w-89.5 [--s:0.54] xl:top-11 xl:left-148.25 xl:[--s:0.98]">
        <OrderCard
          order={EXAMPLE_ORDER}
          stage="shipping"
          fixedNow={EXAMPLE_ORDER_NOW_MS}
          singleColumn
        />
      </ScaledDecor>
    </PanelFrame>
  );
}
