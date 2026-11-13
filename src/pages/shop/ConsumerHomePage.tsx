import { useEffect, useState } from 'react';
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
import { buttonClassName, Icon, Skeleton, SkeletonGroup } from '../../components/ui';
import { ROUTES } from '../../routes/paths';
import { cx, FOCUS_RING } from '../../components/ui/classNames';
import { HOME_SECTION_SIZE, type HomeSection } from './homeSections';
import { useBannerAutoplay } from './useBannerAutoplay';
import { useSwipe } from './useSwipe';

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
  /** 꾸밈용 배경 이미지(ROC-278). 데스크톱(1280 이상)·모바일 파일을 나눠 내려받는다. 없으면 배경색만 쓴다. */
  image?: { desktop: string; mobile: string };
  /** 배경색 클래스. 이미지를 불러오지 못할 때 남는다. 없으면 bg-tint. */
  backgroundClassName?: string;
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
}

function formatBannerIndex(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * 배너(자리표시 포함)를 감싸는 자리. 모바일(1280 미만)은 본문 상자(CONSUMER_CONTAINER_CLASS)처럼 좌우 16px 안쪽에서
 * 배너가 최대 1152로 가운데에 놓이고(배너의 mx-auto·max-w-288), 데스크톱은 좌우 여백 없이 전체 너비를 쓴다.
 */
const BANNER_SLOT_CLASS = 'mb-5 px-4 xl:mb-10 xl:px-0';

/** 데스크톱 레이아웃이 시작하는 너비. Tailwind `xl`(80rem = 1280px)과 같다. 배경 이미지 파일을 고르는 데에도 쓴다. */
const BANNER_DESKTOP_MEDIA = '(min-width: 80rem)';

/** 지금 화면 너비에 맞는 파일 하나만 미리 받는다(데스크톱·모바일을 둘 다 받지 않는다). */
function preloadBannerImage(image: { desktop: string; mobile: string }) {
  const isDesktop =
    typeof window.matchMedia === 'function' && window.matchMedia(BANNER_DESKTOP_MEDIA).matches;
  new Image().src = isDesktop ? image.desktop : image.mobile;
}

/** 자동 넘김 멈추기·시작 버튼 안의 아이콘(12px). 멈춘 상태면 재생(▶), 도는 중이면 일시정지(❚❚)를 그린다. */
function AutoplayIcon({ isStopped }: { isStopped: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 12 12" className="size-3 fill-current">
      {isStopped ? (
        <path d="M3 1.5v9l7.5-4.5z" />
      ) : (
        <>
          <rect x="2.5" y="1.5" width="2.5" height="9" rx="0.5" />
          <rect x="7" y="1.5" width="2.5" height="9" rx="0.5" />
        </>
      )}
    </svg>
  );
}

/** 데스크톱 배너 양쪽 화살표(96:62·96:65). 모바일에는 없다(102:967). */
const ARROW_BUTTON_CLASS = cx(
  'flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-fg hover:bg-sunk max-xl:hidden',
  FOCUS_RING,
);

/**
 * 홈 상단 배너(데스크톱 96:52, 모바일 102:967).
 * 데스크톱은 화면 전체 너비·높이 360 고정에 가로로 [이전][문구 1152][다음]을 놓고, 문구 블록은 가운데에 둬 아래 섹션과 같은 내용 열(1152)에 맞춘다.
 * 순서 표시는 어두운 반투명 칩(ink/70 + 흰 글자, 대비 6.6:1 이상) 안에 두어 이미지 위에서도 읽힌다. 데스크톱은 배너 아래에서 24px 띄워 가운데에,
 * 모바일은 오른쪽 아래(버튼 줄 오른쪽 끝)에 놓는다. 칩 안에 자동 넘김 멈추기·시작 버튼이 있고, DOM에서는 캐러셀 맨 앞에 둔다.
 * 자동 넘김(5초, 마우스·포커스 시 멈춤, 동작 줄이기면 시작 안 함)은 useBannerAutoplay가 맡고, 도는 동안은 슬라이드 내용의 알림(aria-live)을 끈다.
 * 배경 이미지(ROC-278)는 꾸밈용이라 빈 alt로 읽히지 않게 하고, 글·버튼 뒤(-z-10)에 깔아 클릭을 가로채지 않는다.
 * 보이는 배너의 이미지만 내려받는다(picture의 media로 데스크톱·모바일 파일 중 하나). 첫 배너만 바로, 나머지는 지연 로딩하되
 * 다음 배너의 이미지는 현재 배너가 보이는 동안 미리 받아 넘길 때 바탕색만 보이지 않게 한다. 넘길 때는 짧은 페이드(동작 줄이기면 없음).
 * 1920px(120rem) 이상에서는 이미지를 1920×360 원래 비율로 가운데 두고(확대해 위아래가 잘리지 않게), 남는 양옆은 배너 바탕 그라데이션으로 채워
 * 이미지 좌우 가장자리를 마스크로 부드럽게 잇는다(index.css의 banner-edge-fade·banner-wide-*).
 * 모바일(xl 미만)은 멈추기·시작 버튼을 숨기고 숫자만 보인다(사용자 결정). 자동 넘김은 모바일에서도 돈다.
 * 터치·펜은 좌우 스와이프로 넘길 수 있다(useSwipe). 손가락이 닿아 있는 동안은 자동 넘김이 멈추고 세로 스크롤은 막지 않는다(touch-pan-y).
 * 이미지는 배너를 덮고(object-cover, 가운데 기준) 대상이 오른쪽에 있어 좁은 데스크톱(1280)에서 좌우가 잘려도 대상은 남는다.
 */
function HomeBannerCarousel({ banners }: { banners: readonly HomeBanner[] }) {
  const [index, setIndex] = useState(0);
  // 불러오지 못한 이미지의 배너 id. 깨진 그림 아이콘이 배경색 위에 남지 않도록 그 배너는 이미지를 그리지 않는다.
  const [failedImageIds, setFailedImageIds] = useState<readonly string[]>([]);
  const current = banners[index % banners.length];
  const counter = `${formatBannerIndex(index + 1)} / ${formatBannerIndex(banners.length)}`;
  const hasMany = banners.length > 1;

  function move(step: number) {
    setIndex((value) => (value + step + banners.length) % banners.length);
  }

  // 터치·펜 스와이프(마우스 드래그는 제외). 왼쪽으로 밀면 다음, 오른쪽으로 밀면 이전이다(화살표와 같은 순환 규칙).
  const swipe = useSwipe({ enabled: hasMany, onSwipe: move });
  const autoplay = useBannerAutoplay({
    enabled: hasMany,
    activeKey: index,
    onAdvance: () => move(1),
    isHeld: swipe.isTouching,
  });

  const nextImage = hasMany ? banners[(index + 1) % banners.length].image : undefined;
  const nextDesktopImage = nextImage?.desktop;
  const nextMobileImage = nextImage?.mobile;
  // 외부(브라우저 이미지 캐시)에 맞추는 일이라 effect에 둔다.
  useEffect(() => {
    if (nextDesktopImage && nextMobileImage) {
      preloadBannerImage({ desktop: nextDesktopImage, mobile: nextMobileImage });
    }
  }, [nextDesktopImage, nextMobileImage]);

  return (
    <div className={BANNER_SLOT_CLASS}>
      <section
        aria-roledescription="carousel"
        aria-label="오늘의 장보기"
        className={cx(
          'relative isolate mx-auto flex touch-pan-y touch-pinch-zoom max-w-288 flex-col gap-2 overflow-hidden rounded-md p-5 transition-colors duration-300 motion-reduce:transition-none xl:max-w-none xl:h-90 xl:flex-row xl:items-center xl:gap-6 xl:rounded-none xl:px-8 xl:py-10',
          current.backgroundClassName ?? 'bg-tint',
        )}
        {...autoplay.containerProps}
        {...swipe.swipeProps}
      >
        {/* 캐러셀 첫 번째 컨트롤(WAI-ARIA carousel 패턴: 멈추기·시작 버튼이 탭 순서 맨 앞). absolute라 화면 위치는 DOM 순서와 무관하다. */}
        <div
          className={cx(
            'absolute right-5 bottom-6 flex items-center gap-1 rounded-full bg-ink/70 py-1 pr-3 text-on-ink xl:right-auto xl:left-1/2 xl:-translate-x-1/2 xl:py-0.5',
            // 모바일은 버튼 없이 숫자만이라 양쪽 안쪽 여백이 같다. 데스크톱은 왼쪽 끝에 24px 버튼이 있어 그쪽을 좁힌다.
            hasMany ? 'pl-3 xl:pl-0.5' : 'pl-3',
          )}
        >
          {hasMany && (
            <button
              type="button"
              aria-label={autoplay.isStopped ? '자동 넘김 시작' : '자동 넘김 멈추기'}
              onClick={autoplay.toggle}
              className={cx(
                'flex size-6 items-center justify-center rounded-full hover:bg-on-ink/20 max-xl:hidden',
                FOCUS_RING,
              )}
            >
              <AutoplayIcon isStopped={autoplay.isStopped} />
            </button>
          )}
          {/* 보이는 숫자는 시각 전용이다. 같은 순서는 아래 슬라이드 알림 영역의 sr-only 글자로 읽힌다. 칩 안 멈춤 버튼은 그대로 접근된다. */}
          <p aria-hidden="true" className="text-body-sm-strong">
            {counter}
          </p>
        </div>
        {current.image && !failedImageIds.includes(current.id) && (
          // key: 배너를 넘길 때 이전 이미지가 새 이미지를 받는 동안 남지 않게 새로 그린다.
          <picture
            key={current.id}
            className="banner-edge-fade pointer-events-none absolute inset-0 -z-10 animate-banner-fade motion-reduce:animate-none min-[120rem]:right-auto min-[120rem]:left-1/2 min-[120rem]:w-[1920px] min-[120rem]:-translate-x-1/2"
          >
            <source media={BANNER_DESKTOP_MEDIA} srcSet={current.image.desktop} />
            <img
              src={current.image.mobile}
              alt=""
              loading={index === 0 ? 'eager' : 'lazy'}
              fetchPriority={index === 0 ? 'high' : 'auto'}
              decoding="async"
              onError={() => setFailedImageIds((ids) => [...ids, current.id])}
              className="size-full object-cover"
            />
          </picture>
        )}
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
        {/*
          슬라이드 내용 전체가 알림 영역이다(ROC-273). 바뀐 내용(머리말·제목·설명·버튼)을 읽게 하되, 안쪽에 알림 영역을 또 두지 않는다.
          자동으로 넘기는 동안(isRotating)은 5초마다 읽히지 않도록 off, 멈춘 동안(마우스 hover·키보드 포커스·사용자 정지·동작 줄이기)에는
          직접 이전·다음으로 넘기면 읽도록 polite로 둔다(WAI-ARIA carousel 패턴).
          순서(n / 5)도 이 영역 안의 화면에 안 보이는(sr-only) 글자로 두어 넘길 때 내용과 함께 읽히게 하고(ROC-273), 순서 칩의 보이는 숫자는
          읽기 프로그램에서 숨겨 중복해서 읽지 않는다.
        */}
        <div
          aria-live={autoplay.isRotating ? 'off' : 'polite'}
          className="flex min-w-0 flex-1 flex-col gap-2 xl:mx-auto xl:w-288 xl:flex-initial xl:gap-3"
        >
          <p className="text-caption text-sub xl:hidden">{current.kicker}</p>
          <p className="hidden self-start rounded-full bg-surface px-2 py-0.5 text-badge text-primary-d xl:block">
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
          </div>
          <p className="sr-only">{`배너 ${counter}`}</p>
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
            'inline-flex shrink-0 items-center rounded-xs text-body-sm-strong whitespace-nowrap text-fg2 hover:text-fg',
            FOCUS_RING,
          )}
        >
          전체보기
          <Icon name="next" size={16} />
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

/**
 * 대결을 알리는 장식(Figma promo 96:154·102:1023의 motif · 대결). 상품 사진 자리 두 장이 겹치고 가운데에 VS 표시를 둔다.
 * 월드컵 대표 이미지 API가 아직 없어(ROC-324) 사진 대신 자리 모양만 그린다. 읽을 내용이 없어 스크린리더에서는 숨긴다.
 */
function VersusMotif() {
  return (
    <div aria-hidden="true" className="relative flex shrink-0">
      <span className="flex size-10 items-center justify-center rounded-md border border-line bg-surface xl:size-14">
        <span className="size-6.5 rounded-sm bg-sunk xl:size-9" />
      </span>
      <span className="-ml-5 flex size-10 items-center justify-center rounded-md bg-tint2 xl:-ml-7 xl:size-14">
        <span className="size-6.5 rounded-sm bg-tint xl:size-9" />
      </span>
      <span className="absolute top-1/2 left-1/2 flex size-5.5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-point text-badge text-on-point xl:size-7">
        VS
      </span>
    </div>
  );
}

/**
 * 상품 월드컵 홍보 카드(Figma promo 96:154 데스크톱, 102:1023 모바일). 참여 버튼은 월드컵 목록(/worldcup, ROC-271)으로 이동하는 링크다.
 * 왼쪽에 대결 장식, 오른쪽에 주요 행동(primary) 버튼을 둔다(ROC-321, 이전에는 글자뿐인 띠에 보조 버튼이었다).
 */
function WorldCupPromo() {
  return (
    <section
      aria-label="상품 월드컵"
      className="flex items-center gap-3 rounded-md bg-tint p-4 xl:gap-5 xl:px-7 xl:py-6"
    >
      <VersusMotif />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 xl:gap-1">
        <p className="text-body-strong text-fg xl:hidden">상품 월드컵</p>
        <p className="hidden text-h3 text-fg xl:block">상품 월드컵</p>
        <p className="text-caption text-sub xl:hidden">두 상품 중 마음에 드는 쪽 고르기</p>
        <p className="hidden text-body-sm text-fg2 xl:block">
          상품이 둘씩 맞붙어요. 내 취향 1등을 골라 보세요.
        </p>
      </div>
      <Link
        to={ROUTES.worldCup.path}
        className={buttonClassName({ variant: 'primary', size: 'sm', className: 'xl:hidden' })}
      >
        참여
      </Link>
      <Link
        to={ROUTES.worldCup.path}
        className={buttonClassName({ variant: 'primary', className: 'max-xl:hidden' })}
      >
        참여하기
      </Link>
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
        <div className="flex items-center gap-3 rounded-md bg-sunk2 p-4 xl:gap-5 xl:px-7 xl:py-6">
          <Skeleton className="h-10 w-15 shrink-0 xl:h-14 xl:w-21" />
          {/* 모바일은 실제 글 영역(제목 21 + 간격 2 + 설명 18 = 41px)과 같은 높이로 맞춰 카드 높이(73px)가 바뀌지 않게 한다. 데스크톱은 장식(56px)이 더 커서 높이를 정한다. */}
          <div className="flex min-w-0 flex-1 flex-col gap-0.5 max-xl:h-10.25 max-xl:justify-center xl:gap-1">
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
        <WorldCupPromo />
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
