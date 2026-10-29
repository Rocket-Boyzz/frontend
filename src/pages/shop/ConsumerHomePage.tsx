import { useState } from 'react';
import { Link } from 'react-router';
import { CONSUMER_CONTAINER_CLASS } from '../../components/consumer/consumerMenu';
import { EmptyState } from '../../components/shop/EmptyState';
import { LoadErrorNotice } from '../../components/shop/LoadErrorNotice';
import {
  PRODUCT_GRID_CLASS,
  ProductCard,
  ProductCardSkeleton,
} from '../../components/shop/ProductCard';
import type { ProductSummary } from '../../components/shop/productTypes';
import { Button, buttonClassName, Icon, Skeleton, SkeletonGroup } from '../../components/ui';
import { cx, FOCUS_RING } from '../../components/ui/classNames';
import { ROUTES } from '../../routes/paths';

const SCREEN_ID = 'SCR-005';

/** 홈 섹션 하나에 보여 줄 상품 수. 데스크톱 4개(1줄), 모바일은 앞의 2개만 보인다(96:69·102:974). */
export const HOME_SECTION_SIZE = 4;
const MOBILE_SECTION_SIZE = 2;

/** 홈 상단 배너 한 장(96:52·102:967). 배너 내용을 어디서 받는지는 문서에 없다(보고 참고). */
export interface HomeBanner {
  id: string;
  /** 머리말. 예: "오늘의 장보기 · 간편조리식품" */
  kicker: string;
  /** 제목. 줄바꿈은 \n. 예: "간편한 한 끼,\n더 맛있는 일상" */
  title: string;
  /** 데스크톱에만 보이는 설명. */
  description: string;
  /** 데스크톱 버튼 문구. 예: "간편조리식품 둘러보기" */
  actionLabel: string;
  /** 모바일 버튼 문구. 예: "둘러보기" */
  mobileActionLabel: string;
  /** 버튼이 가는 주소. */
  to: string;
}

export interface ConsumerHomePageProps {
  banners?: readonly HomeBanner[];
  /** 신상품(출시 예정 상품) 섹션. 앞의 HOME_SECTION_SIZE개만 보여 준다. */
  newProducts?: readonly ProductSummary[];
  /** 많이 찾는 상품(기존 상품) 섹션. */
  popularProducts?: readonly ProductSummary[];
  /** 사용자 연령대. 있으면 신상품 제목을 "{연령대}가 좋아할 신상품"으로 쓴다. 예: "20대" */
  ageGroupLabel?: string;
  isLoading?: boolean;
  /** 조회 실패. 서버 오류 message를 넘긴다(빈 문자열이면 기본 문구). */
  errorMessage?: string;
  requestId?: string;
  onRetry?: () => void;
  /** 신상 월드컵 참여. 월드컵 화면이 아직 없어 없으면 버튼을 aria-disabled(포커스는 남고 비활성 모양)로 둔다. */
  onJoinWorldCup?: () => void;
}

/** 신상품 섹션 제목. Figma 예시는 "20대가 좋아할 신상품"이다. 연령대가 없을 때 문구는 Figma에 없어 정했다. */
function newProductsTitle(ageGroupLabel?: string): string {
  return ageGroupLabel ? `${ageGroupLabel}가 좋아할 신상품` : '새로 나온 신상품';
}

function formatBannerIndex(value: number): string {
  return String(value).padStart(2, '0');
}

const ARROW_BUTTON_CLASS = cx(
  'flex size-10 items-center justify-center rounded-full border border-line bg-surface text-fg hover:bg-sunk',
  FOCUS_RING,
);

function HomeBannerCarousel({ banners }: { banners: readonly HomeBanner[] }) {
  const [index, setIndex] = useState(0);
  const current = banners[index % banners.length];
  const counter = `${formatBannerIndex(index + 1)} / ${formatBannerIndex(banners.length)}`;
  const hasMany = banners.length > 1;

  function move(step: number) {
    setIndex((value) => (value + step + banners.length) % banners.length);
  }

  return (
    <section
      aria-roledescription="carousel"
      aria-label="오늘의 장보기"
      className="flex flex-col gap-2 rounded-md bg-navy-tint p-5 xl:flex-row xl:items-center xl:gap-6 xl:px-12 xl:py-10"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-2 xl:gap-3">
        <p className="text-caption text-sub xl:hidden">{current.kicker}</p>
        <p className="hidden self-start rounded-full bg-sunk2 px-2 py-0.5 text-badge text-sub xl:block">
          {current.kicker}
        </p>
        <p className="text-h2 whitespace-pre-line text-fg xl:text-h1">{current.title}</p>
        <p className="hidden text-body-lg text-fg2 xl:block">{current.description}</p>
        <div className="flex items-center justify-between">
          <Link
            to={current.to}
            className={buttonClassName({ variant: 'primary', size: 'sm', className: 'xl:hidden' })}
          >
            {current.mobileActionLabel}
          </Link>
          <Link
            to={current.to}
            className={buttonClassName({ variant: 'primary', className: 'hidden xl:inline-flex' })}
          >
            {current.actionLabel}
          </Link>
          <p aria-live="polite" className="text-body-sm-strong text-fg2 xl:hidden">
            {counter}
          </p>
        </div>
      </div>
      <div className="hidden shrink-0 flex-col items-end gap-3 xl:flex">
        {hasMany && (
          <div className="flex gap-2">
            <button
              type="button"
              aria-label="이전 배너"
              onClick={() => move(-1)}
              className={ARROW_BUTTON_CLASS}
            >
              <Icon name="back" />
            </button>
            <button
              type="button"
              aria-label="다음 배너"
              onClick={() => move(1)}
              className={ARROW_BUTTON_CLASS}
            >
              <Icon name="next" />
            </button>
          </div>
        )}
        <p aria-live="polite" className="text-body-sm-strong text-fg2">
          {counter}
        </p>
      </div>
    </section>
  );
}

interface ProductSectionProps {
  id: string;
  title: string;
  description: { desktop: string; mobile: string };
  products: readonly ProductSummary[];
}

function ProductSection({ id, title, description, products }: ProductSectionProps) {
  const titleId = `${id}-title`;
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3 xl:gap-4">
      <div className="flex items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-0.5 xl:gap-1">
          <h2 id={titleId} className="text-h3 text-fg xl:text-h2">
            {title}
          </h2>
          <p className="text-caption text-sub xl:hidden">{description.mobile}</p>
          <p className="hidden text-body-sm text-sub xl:block">{description.desktop}</p>
        </div>
        <Link
          to={ROUTES.shop.path}
          aria-label={`${title} 전체보기`}
          className={cx(
            'shrink-0 rounded-xs text-body-sm-strong whitespace-nowrap text-fg2 hover:text-fg',
            FOCUS_RING,
          )}
        >
          전체보기 ›
        </Link>
      </div>
      <ul className={PRODUCT_GRID_CLASS}>
        {products.slice(0, HOME_SECTION_SIZE).map((product, index) => (
          <li key={product.id} className={cx(index >= MOBILE_SECTION_SIZE && 'max-xl:hidden')}>
            <ProductCard product={product} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function WorldCupPromo({ onJoin }: { onJoin?: () => void }) {
  // 월드컵 화면이 생기기 전에는 버튼 모양만 두고, 누를 수 없음을 화면 읽기 프로그램에 알린다.
  const buttonProps = onJoin ? { onClick: onJoin } : { 'aria-disabled': true };
  return (
    <section
      aria-label="신상 월드컵"
      className="flex items-center gap-3 rounded-md bg-tint p-4 xl:gap-4 xl:px-7 xl:py-6"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 xl:gap-1">
        <p className="text-body-strong text-fg xl:hidden">신상 월드컵</p>
        <p className="hidden text-h3 text-fg xl:block">나왔으면 좋겠는 신상 월드컵</p>
        <p className="text-caption text-sub xl:hidden">둘 중 더 나왔으면 하는 상품 고르기</p>
        <p className="hidden text-body-sm text-fg2 xl:block">
          상품이 둘씩 맞붙어요. 고르는 순간이 선호 데이터가 돼요.
        </p>
      </div>
      <Button size="sm" className="xl:hidden" {...buttonProps}>
        참여
      </Button>
      <Button className="hidden xl:inline-flex" {...buttonProps}>
        참여하기
      </Button>
    </section>
  );
}

/** 불러오는 중(199:2817 데스크톱, 199:3103 모바일). 배너·섹션 머리·카드·월드컵 자리를 자리표시로 그린다. */
function HomeSkeleton() {
  return (
    <SkeletonGroup label="홈 상품을 불러오는 중" className="flex flex-col gap-5 xl:gap-10">
      {/* 배너: 바탕이 자리표시 색(sunk2)이라 안의 막대는 보이지 않고 높이만 맞춘다. */}
      <div className="flex flex-col gap-2 rounded-md bg-sunk2 p-5 xl:flex-row xl:items-center xl:gap-6 xl:px-12 xl:py-10">
        <div className="flex flex-col gap-2 xl:hidden">
          <Skeleton className="h-3 w-36.25" />
          <Skeleton className="h-4 w-32.5" />
          <div className="flex items-center justify-between">
            <div className="flex h-9 items-center px-3.5">
              <Skeleton className="h-3.5 w-12" />
            </div>
            <Skeleton className="h-3.5 w-10.25" />
          </div>
        </div>
        <div className="hidden min-w-0 flex-1 flex-col items-start gap-3 xl:flex">
          <div className="px-2 py-0.5">
            <Skeleton className="h-2.5 w-33.25" />
          </div>
          <Skeleton className="h-4 w-38.5" />
          <Skeleton className="h-4 w-96" />
          <div className="flex h-12 items-center px-5">
            <Skeleton className="h-4 w-35" />
          </div>
        </div>
        <div className="hidden shrink-0 flex-col items-end gap-3 xl:flex">
          <div className="flex gap-2">
            <div className="size-10 rounded-full border border-line bg-surface" />
            <div className="size-10 rounded-full border border-line bg-surface" />
          </div>
          <Skeleton className="h-3.5 w-10.25" />
        </div>
      </div>
      {[0, 1].map((section) => (
        <div key={section} className="flex flex-col gap-3 xl:gap-4">
          <div className="flex items-end justify-between">
            <div className="flex flex-col gap-0.5 xl:gap-1">
              <Skeleton className="h-4 w-36 xl:w-44" />
              <Skeleton className="h-3 w-20.5 xl:h-3.5 xl:w-44" />
            </div>
            <Skeleton className="h-3.5 w-13.5" />
          </div>
          <div className={PRODUCT_GRID_CLASS}>
            {Array.from({ length: HOME_SECTION_SIZE }, (_, index) => (
              <div key={index} className={cx(index >= MOBILE_SECTION_SIZE && 'max-xl:hidden')}>
                <ProductCardSkeleton />
              </div>
            ))}
          </div>
        </div>
      ))}
      <div className="flex items-center gap-3 rounded-md bg-sunk2 p-4 xl:gap-4 xl:px-7 xl:py-6">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 xl:gap-1">
          <Skeleton className="h-3.5 w-16.75 xl:h-4 xl:w-47" />
          <Skeleton className="h-3 w-41.75 xl:h-3.5 xl:w-74.25" />
        </div>
        <div className="flex h-9 items-center rounded-sm border border-line2 bg-surface px-3.5 xl:h-12 xl:px-5">
          <Skeleton className="h-3.5 w-6 xl:h-4 xl:w-13.75" />
        </div>
      </div>
    </SkeletonGroup>
  );
}

/**
 * SCR-005 소비자 홈(Figma 96:5 데스크톱, 102:944 모바일 390).
 * 신상품과 많이 찾는 상품을 섹션으로 나눈다. 상품 유형 배지·브랜드명은 두지 않는다(D21·D2).
 * 데이터 조회·노출 이벤트는 연동 Task(ROC-32·76)가 props로 넘긴다.
 */
export function ConsumerHomePage({
  banners = [],
  newProducts = [],
  popularProducts = [],
  ageGroupLabel,
  isLoading = false,
  errorMessage,
  requestId,
  onRetry,
  onJoinWorldCup,
}: ConsumerHomePageProps) {
  const hasError = errorMessage !== undefined;
  const isEmpty = newProducts.length === 0 && popularProducts.length === 0;

  function renderContent() {
    if (isLoading) return <HomeSkeleton />;
    if (hasError) {
      return (
        <LoadErrorNotice
          message={errorMessage || undefined}
          requestId={requestId}
          onRetry={onRetry}
        />
      );
    }
    return (
      <>
        {banners.length > 0 && <HomeBannerCarousel banners={banners} />}
        {isEmpty && (
          // Figma에 없는 상태. 장보기 검색 결과 없음(97:307) 상자 모양으로 만들었다.
          <EmptyState
            title="아직 진열된 상품이 없어요"
            description="새 상품이 진열되면 여기에서 먼저 보여 드릴게요."
          />
        )}
        {newProducts.length > 0 && (
          <ProductSection
            id="home-new"
            title={newProductsTitle(ageGroupLabel)}
            description={{
              desktop: '아직 팔지 않는 신상, 먼저 담아 보세요',
              mobile: '먼저 담아 보세요',
            }}
            products={newProducts}
          />
        )}
        {popularProducts.length > 0 && (
          <ProductSection
            id="home-popular"
            title="함께 비교해 보세요"
            description={{
              desktop: '같은 분류에서 많이 찾는 상품',
              mobile: '같은 분류에서 많이 찾는 상품',
            }}
            products={popularProducts}
          />
        )}
        <WorldCupPromo onJoin={onJoinWorldCup} />
      </>
    );
  }

  return (
    <main
      data-screen-id={SCREEN_ID}
      className={cx(
        CONSUMER_CONTAINER_CLASS,
        'flex flex-col gap-5 pt-4 pb-6 xl:gap-10 xl:pt-8 xl:pb-16',
      )}
    >
      {/* Figma 홈에는 화면 제목 글자가 없어 화면 읽기 프로그램에만 알린다. */}
      <h1 className="sr-only">홈</h1>
      {renderContent()}
    </main>
  );
}
