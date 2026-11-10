import { useState } from 'react';
import { Link } from 'react-router';
import { CONSUMER_CONTAINER_CLASS } from '../../components/consumer/consumerMenu';
import { EmptyState } from '../../components/shop/EmptyState';
import { type LoadError, LoadErrorNotice } from '../../components/shop/LoadErrorNotice';
import {
  PRODUCT_GRID_CLASS,
  ProductCard,
  ProductCardSkeleton,
} from '../../components/shop/ProductCard';
import { shopCategoryPath } from '../../components/shop/productPaths';
import { Button, buttonClassName, Icon, Skeleton, SkeletonGroup } from '../../components/ui';
import { cx, FOCUS_RING } from '../../components/ui/classNames';
import { HOME_SECTION_SIZE, type HomeSection } from './homeSections';

const SCREEN_ID = 'SCR-005';

/** 모바일은 섹션마다 앞의 2개만 보인다(102:974). */
const MOBILE_SECTION_SIZE = 2;

/** 홈 상단 배너 한 장(96:52·102:967). 내용은 프론트 고정값이다(`homeBanners.ts`). */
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
  /**
   * 분류별 상품 섹션(위에서 아래 순서). 섹션마다 앞의 HOME_SECTION_SIZE개만 보여 주고, 상품이 0개인 섹션은 그리지 않는다.
   * 아직 받지 못한 섹션(isLoading)은 숨기지 않고 섹션 자리표시를 그린다.
   */
  sections?: readonly HomeSection[];
  isLoading?: boolean;
  /** 조회 실패. 있으면 오류 상태다(message가 없으면 기본 문구). 서버 오류의 message·requestId를 넘긴다. */
  error?: LoadError;
  onRetry?: () => void;
  /** 신상 월드컵 참여. 월드컵 화면이 아직 없어 없으면 버튼을 aria-disabled(포커스는 남고 비활성 모양)로 둔다. */
  onJoinWorldCup?: () => void;
}

function formatBannerIndex(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * 배너(자리표시 포함)를 감싸는 자리. 모바일(1280 미만)은 본문 상자(CONSUMER_CONTAINER_CLASS)처럼 좌우 16px 안쪽에서
 * 배너가 최대 1152로 가운데에 놓이고(배너의 mx-auto·max-w-288), 데스크톱은 좌우 여백 없이 전체 너비를 쓴다.
 */
const BANNER_SLOT_CLASS = 'mb-5 px-4 xl:mb-10 xl:px-0';

/** 데스크톱 배너 양쪽 화살표(96:62·96:65). 모바일에는 없다(102:967). */
const ARROW_BUTTON_CLASS = cx(
  'flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-fg hover:bg-sunk max-xl:hidden',
  FOCUS_RING,
);

/**
 * 홈 상단 배너(데스크톱 96:52, 모바일 102:967).
 * 데스크톱은 화면 전체 너비·높이 360 고정에 가로로 [이전][문구 1152][다음]을 놓고, 문구 블록은 가운데에 둬 아래 섹션과 같은 내용 열(1152)에 맞춘다.
 * 순서 표시는 배너 아래에서 24px 띄워 가운데에 겹친다. 모바일은 기존 모양 그대로다.
 */
function HomeBannerCarousel({ banners }: { banners: readonly HomeBanner[] }) {
  const [index, setIndex] = useState(0);
  const current = banners[index % banners.length];
  const counter = `${formatBannerIndex(index + 1)} / ${formatBannerIndex(banners.length)}`;
  const hasMany = banners.length > 1;

  function move(step: number) {
    setIndex((value) => (value + step + banners.length) % banners.length);
  }

  return (
    <div className={BANNER_SLOT_CLASS}>
      <section
        aria-roledescription="carousel"
        aria-label="오늘의 장보기"
        className="mx-auto flex max-w-288 flex-col gap-2 rounded-md bg-navy-tint p-5 xl:relative xl:max-w-none xl:h-90 xl:flex-row xl:items-center xl:gap-6 xl:rounded-none xl:px-8 xl:py-10"
      >
        {hasMany && (
          <button
            type="button"
            aria-label="이전 배너"
            onClick={() => move(-1)}
            className={ARROW_BUTTON_CLASS}
          >
            <Icon name="back" />
          </button>
        )}
        {/* 가운데 정렬(xl:mx-auto): 화살표가 없는 한 장짜리 배너도 내용 열에 맞는다. */}
        <div className="flex min-w-0 flex-1 flex-col gap-2 xl:mx-auto xl:w-288 xl:flex-initial xl:gap-3">
          <p className="text-caption text-sub xl:hidden">{current.kicker}</p>
          <p className="hidden self-start rounded-full bg-sunk2 px-2 py-0.5 text-badge text-sub xl:block">
            {current.kicker}
          </p>
          <p className="text-h2 whitespace-pre-line text-fg xl:text-h1">{current.title}</p>
          <p className="hidden text-body-lg text-fg2 xl:block">{current.description}</p>
          <div className="flex items-center justify-between">
            <Link
              to={current.to}
              className={buttonClassName({
                variant: 'primary',
                size: 'sm',
                className: 'xl:hidden',
              })}
            >
              {current.mobileActionLabel}
            </Link>
            <Link
              to={current.to}
              className={buttonClassName({ variant: 'primary', className: 'max-xl:hidden' })}
            >
              {current.actionLabel}
            </Link>
            <p aria-live="polite" className="text-body-sm-strong text-fg2 xl:hidden">
              {counter}
            </p>
          </div>
        </div>
        {hasMany && (
          <button
            type="button"
            aria-label="다음 배너"
            onClick={() => move(1)}
            className={ARROW_BUTTON_CLASS}
          >
            <Icon name="next" />
          </button>
        )}
        <p
          aria-live="polite"
          className="text-body-sm-strong text-fg2 max-xl:hidden xl:absolute xl:bottom-6 xl:left-1/2 xl:-translate-x-1/2"
        >
          {counter}
        </p>
      </section>
    </div>
  );
}

function ProductSection({ categoryId, title, subtitle, products }: HomeSection) {
  const titleId = `home-section-${categoryId}-title`;
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3 xl:gap-4">
      <div className="flex items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-0.5 xl:gap-1">
          <h2 id={titleId} className="text-h3 text-fg xl:text-h2">
            {title}
          </h2>
          <p className="text-caption text-sub xl:text-body-sm">{subtitle}</p>
        </div>
        <Link
          to={shopCategoryPath(categoryId)}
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
      <Button className="max-xl:hidden" {...buttonProps}>
        참여하기
      </Button>
    </section>
  );
}

/**
 * 상품 섹션 하나의 자리표시(199:2817·199:3103의 섹션 부분). 홈 전체 자리표시와 아직 받지 못한 섹션이 같은 모양을 쓴다.
 * 섹션 제목·부제는 아직 상품이 없어 막대로 그린다.
 */
function HomeSectionPlaceholder() {
  return (
    <div className="flex flex-col gap-3 xl:gap-4">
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
  );
}

/**
 * 불러오는 중(199:2817 데스크톱, 199:3103 모바일). 배너·섹션 머리·카드·월드컵 자리를 자리표시로 그린다.
 * 배너 자리표시는 실제 배너처럼 데스크톱에서 화면 전체 너비라 본문 너비 상자 밖에 두고, 나머지만 상자 안에 둔다.
 */
function HomeSkeleton() {
  return (
    <SkeletonGroup label="홈 상품을 불러오는 중">
      {/* 배너: 바탕이 자리표시 색(sunk2)이라 안의 막대는 보이지 않고 높이만 맞춘다. */}
      <div className={BANNER_SLOT_CLASS}>
        <div className="mx-auto flex max-w-288 flex-col gap-2 rounded-md bg-sunk2 p-5 xl:relative xl:max-w-none xl:h-90 xl:flex-row xl:items-center xl:gap-6 xl:rounded-none xl:px-8 xl:py-10">
          <div className="size-10 shrink-0 rounded-full border border-line bg-surface max-xl:hidden" />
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
          <div className="hidden min-w-0 flex-col items-start gap-3 xl:mx-auto xl:flex xl:w-288">
            <div className="px-2 py-0.5">
              <Skeleton className="h-2.5 w-33.25" />
            </div>
            <Skeleton className="h-4 w-38.5" />
            <Skeleton className="h-4 w-96" />
            <div className="flex h-12 items-center px-5">
              <Skeleton className="h-4 w-35" />
            </div>
          </div>
          <div className="size-10 shrink-0 rounded-full border border-line bg-surface max-xl:hidden" />
          <Skeleton className="h-3.5 w-10.25 max-xl:hidden xl:absolute xl:bottom-6 xl:left-1/2 xl:-translate-x-1/2" />
        </div>
      </div>
      <div className={cx(CONSUMER_CONTAINER_CLASS, 'flex flex-col gap-5 xl:gap-10')}>
        {[0, 1].map((section) => (
          <HomeSectionPlaceholder key={section} />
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
      </div>
    </SkeletonGroup>
  );
}

/**
 * SCR-005 소비자 홈(Figma 96:5 데스크톱, 102:944 모바일 390).
 * 상품을 분류별 섹션으로 나눈다. 섹션 제목·부제는 homeSections.ts에서 정한다. 상품 유형 배지·브랜드명은 두지 않는다(D21·D2).
 * 데이터 조회는 ConsumerHomeContainer가 맡는다. 노출 이벤트는 이 화면이 보내지 않고, ROC-192에서 ConsumerHomeContainer가
 * useImpressionEvents(ROC-76)로 붙였다.
 * 섹션은 사라지지 않는다. 일부 섹션을 받지 못했으면 그 자리에 섹션 자리표시를 두고 섹션별 오류 안내는 두지 않는다.
 * 모바일은 섹션마다 앞의 2개만 보이지만 나머지 2개도 DOM에 그려지고 CSS(max-xl:hidden)로만 숨긴다.
 */
export function ConsumerHomePage({
  banners = [],
  sections = [],
  isLoading = false,
  error,
  onRetry,
  onJoinWorldCup,
}: ConsumerHomePageProps) {
  // 아직 받지 못한 섹션이 있으면 비었다고 단정하지 않는다(그 섹션은 자리표시로 남는다).
  const isEmpty = sections.every((section) => !section.isLoading && section.products.length === 0);

  function renderContent() {
    if (error) {
      return <LoadErrorNotice error={error} onRetry={onRetry} />;
    }
    return (
      <>
        {isEmpty && (
          // Figma에 없는 상태. 장보기 검색 결과 없음(97:307) 상자 모양으로 만들었다.
          <EmptyState
            title="아직 진열된 상품이 없어요"
            description="새 상품이 진열되면 여기에서 먼저 보여 드릴게요."
          />
        )}
        {sections.map((section) => {
          // 섹션은 사라지지 않는다. 받지 못했거나 다시 받는 중인 섹션은 자리표시로 두고, 받은 섹션만 상품이 0개이면 그리지 않는다.
          if (section.isLoading) {
            return (
              <SkeletonGroup key={section.categoryId} label={`${section.title} 상품을 불러오는 중`}>
                <HomeSectionPlaceholder />
              </SkeletonGroup>
            );
          }
          return section.products.length > 0 ? (
            <ProductSection key={section.categoryId} {...section} />
          ) : null;
        })}
        <WorldCupPromo onJoin={onJoinWorldCup} />
      </>
    );
  }

  // 배너(자리표시 포함)는 데스크톱에서 화면 전체 너비라 본문 너비 상자(CONSUMER_CONTAINER_CLASS) 밖, main의 직계 자식으로 둔다.
  // main은 너비를 제한하지 않는 블록이고, 나머지 내용만 상자 안에서 1152 열에 맞춘다.
  const showBanner = !isLoading && !error && banners.length > 0;

  return (
    <main
      data-screen-id={SCREEN_ID}
      // 데스크톱은 어느 상태든 위 여백이 0이다(96:51·199:2819). 배너(자리표시)가 헤더 바로 아래에 붙는다.
      className="pt-4 pb-6 xl:pt-0 xl:pb-16"
    >
      {/* Figma 홈에는 화면 제목 글자가 없어 화면 읽기 프로그램에만 알린다. */}
      <h1 className="sr-only">홈</h1>
      {showBanner && <HomeBannerCarousel banners={banners} />}
      {isLoading ? (
        <HomeSkeleton />
      ) : (
        <div className={cx(CONSUMER_CONTAINER_CLASS, 'flex flex-col gap-5 xl:gap-10')}>
          {renderContent()}
        </div>
      )}
    </main>
  );
}
