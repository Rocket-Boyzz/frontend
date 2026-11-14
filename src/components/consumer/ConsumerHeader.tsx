import { useState } from 'react';
import { Link } from 'react-router';
import type { CategoryItem } from '../../pages/biz/productCreateTypes';
import type { CategoryLoadState } from '../shop/categoryLoadState';
import { ROUTES } from '../../routes/paths';
import { ExitPresence, Icon, Logo } from '../ui';
import {
  cx,
  FOCUS_RING,
  HEADER_UTIL_LINK_CLASS,
  ICON_BUTTON_CLASS,
  NAV_ITEM_CLASS,
} from '../ui/classNames';
import { CategoryMenu, type CategoryMenuProps } from './CategoryMenu';
import { CategorySheet } from './CategorySheet';
import {
  CONSUMER_CONTAINER_CLASS,
  CONSUMER_MENU_LABEL,
  STICKY_HEADER_ATTRIBUTE,
  WORLD_CUP_LABEL,
} from './consumerMenu';
import { MobileSearchSheet } from './MobileSearchSheet';
import { SearchField } from './SearchField';
import { isCurrentMenu, useCurrentMenuPath } from './useCurrentMenuPath';

export interface ConsumerHeaderProps {
  /** 사용자 닉네임. 있으면 "{닉네임} 님"으로 보여 준다. */
  nickname?: string;
  /** 장바구니에 담긴 상품 수(종류). 1 이상이면 숫자 배지를 보여 준다. RoleLayout이 로컬 장바구니(ROC-38)로 채운다. */
  cartCount?: number;
  /** 장바구니 버튼. 모달(SCR-008)은 CartProvider가 연다(ROC-38). */
  onOpenCart?: () => void;
  /** 로그아웃 버튼. 로그아웃 처리는 ROC-30. */
  onLogout?: () => void;
  /** 지금 검색 중인 검색어. 있으면 검색창에 채워 보여 준다(Figma 97:252). 바뀌면 입력 중인 글자를 이 값으로 바꾼다. */
  searchKeyword?: string;
  /** 데스크톱 검색창 제출. 앞뒤 공백을 지운 검색어를 넘긴다. 빈 검색어는 넘기지 않는다. */
  onSearchSubmit?: (keyword: string) => void;
  /** 카테고리 분류(GET /categories의 items). 데스크톱 펼침 메뉴와 모바일 카테고리 전체 화면이 같이 쓴다. 없으면 빈 메뉴가 열린다. */
  categories?: readonly CategoryItem[];
  /** 분류 목록 조회 상태. 불러오는 중·실패일 때 카테고리 메뉴 안에 보여 준다(ROC-36). */
  categoryLoad?: CategoryLoadState;
  /** 화면 상태 미리보기용: 카테고리 메뉴를 열린 채로 그린다. */
  categoryMenuPreview?: CategoryMenuProps['preview'];
  /** 화면 상태 미리보기용: 모바일 검색 전체 화면을 열린 채로 그린다. */
  isMobileSearchPreview?: boolean;
  /** 화면 상태 미리보기용: 모바일 카테고리 전체 화면을 열린 채로 그린다. */
  isMobileCategoryPreview?: boolean;
}

/**
 * 데스크톱 검색창 고정 너비 560(Header/Consumer search 93:64). 로고·검색·장바구니 줄은 [1fr · 검색창 · 1fr] 세 칸이라
 * 검색창이 열(1152)의 정가운데에 놓이고, 장바구니 배지 유무·자릿수와 상관없이 움직이지 않는다.
 */
const DESKTOP_SEARCH_WIDTH_CLASS = 'w-140 shrink-0';

interface NavItemProps {
  to: string;
  currentPath: string;
  label: string;
}

/** 데스크톱 메뉴 항목(Nav Item 30:101). 현재 메뉴 판단은 currentPath로 한다(useCurrentMenuPath). */
function NavItem({ to, currentPath, label }: NavItemProps) {
  return (
    <Link
      to={to}
      aria-current={isCurrentMenu(to, currentPath) ? 'page' : undefined}
      className={NAV_ITEM_CLASS}
    >
      {label}
    </Link>
  );
}

/**
 * 장바구니 버튼 크기. 아이콘은 데스크톱 32, 모바일 28이고, 안쪽 여백으로 눌리는 영역을 44×44로 키운다.
 * 같은 크기의 음수 바깥 여백을 줘서 배치에 쓰는 자리는 아이콘 크기 그대로 둔다(아이콘 오른쪽 끝이 열 끝에 맞는다).
 */
const CART_BUTTON_SIZE_CLASS = {
  desktop: { button: 'p-1.5 -m-1.5', icon: 'size-8' },
  mobile: { button: 'p-2 -m-2', icon: 'size-7' },
} as const;

interface CartButtonProps {
  cartCount?: number;
  onOpenCart?: () => void;
  className?: string;
  size: keyof typeof CART_BUTTON_SIZE_CLASS;
}

/** 이전 개수와 지금 개수를 렌더 중에 비교한 기록. pop은 늘어난 횟수(애니메이션 요소의 key)이고 0이면 애니메이션이 없다. */
interface CartCountChange {
  count: number;
  pop: number;
}

/**
 * 헤더 장바구니 버튼. 0개면 빈 바구니, 1개 이상이면 물건이 담긴 바구니 아이콘이다.
 * 개수가 이전보다 늘어난 렌더에서만 아이콘이 튀고 배지가 커졌다 돌아온다(첫 렌더·줄어듦·그대로는 없음).
 * 연속으로 늘어도 다시 시작하도록 pop을 key로 쓴다. 개수 알림은 버튼 이름(aria-label)이 맡고, 아이콘·배지는 읽지 않는다.
 */
function CartButton({ cartCount = 0, onOpenCart, className, size }: CartButtonProps) {
  const hasItems = cartCount > 0;
  const [change, setChange] = useState<CartCountChange>({ count: cartCount, pop: 0 });
  if (change.count !== cartCount) {
    setChange({ count: cartCount, pop: cartCount > change.count ? change.pop + 1 : 0 });
  }
  const isPopping = change.pop > 0;
  const sizeClass = CART_BUTTON_SIZE_CLASS[size];
  return (
    <button
      type="button"
      aria-label={hasItems ? `장바구니, ${cartCount}개 담김` : '장바구니'}
      onClick={onOpenCart}
      // hover 규칙 2(흰 바탕 조작 요소 → bg/sunken).
      className={cx(
        'relative flex shrink-0 items-center rounded-xs hover:bg-sunk',
        sizeClass.button,
        FOCUS_RING,
        className,
      )}
    >
      <span
        key={`icon-${change.pop}`}
        className={cx(
          'flex origin-bottom',
          isPopping && 'animate-cart-pop motion-reduce:animate-none',
        )}
      >
        <Icon
          name={hasItems ? 'cartFilled' : 'cartEmpty'}
          className={cx('text-fg', sizeClass.icon)}
        />
      </span>
      {hasItems && (
        <span
          key={`badge-${change.pop}`}
          aria-hidden="true"
          className={cx(
            'absolute -top-0.5 -right-1.5 rounded-full bg-point px-1.5 py-0.5 text-badge text-on-point',
            isPopping && 'animate-cart-badge-pop motion-reduce:animate-none',
          )}
        >
          {cartCount}
        </span>
      )}
    </button>
  );
}

/**
 * 스크롤해도 화면 위에 남는 헤더 줄(ROC-336, 마켓컬리 방식). 안내 띠·유틸 링크 줄은 위로 올라가고 이 부분만 top 0에 붙는다.
 * sticky는 가장 가까운 블록 부모 안에서만 붙으므로, 감싼 <header>를 display: contents로 둬서(데스크톱 xl:contents, 모바일 contents)
 * 이 요소의 붙는 범위가 소비자 레이아웃 전체가 되게 한다. 이 요소의 높이는 index.css의 scroll-padding-top과 같이 바꾼다.
 * z-30: 본문 안 z-20 패널(장보기 소분류 등)이 고정 헤더 위로 올라오지 않게 한다. 모달은 <dialog>(최상위 레이어)라 영향 없다.
 */
const STICKY_HEADER_PROPS = { [STICKY_HEADER_ATTRIBUTE]: '' };
const STICKY_BAR_CLASS = 'sticky top-0 z-30 shrink-0 border-b border-line3 bg-surface';

/**
 * 데스크톱 헤더(Header/Consumer 93:52, 1440 기준). 안내 띠·흰 바탕은 화면 전체 너비를 쓰고,
 * 오른쪽 링크·로고·검색·장바구니·메뉴 줄의 내용은 본문과 같은 가운데 1152 열(CONSUMER_CONTAINER_CLASS)에 모은다.
 * 각 줄이 열을 가운데에 두려면 가로 자동 여백이 먹도록 줄을 block으로 둔다(flex-col이면 줄 너비가 내용만큼 줄어든다).
 * 스크롤하면 안내 띠·유틸 링크 줄은 올라가고, 로고·검색·장바구니 줄과 메뉴 줄만 위에 고정된다.
 */
function DesktopHeader({
  currentPath,
  nickname,
  cartCount,
  onOpenCart,
  onLogout,
  searchKeyword,
  onSearchSubmit,
  categories = [],
  categoryLoad,
  categoryMenuPreview,
}: ConsumerHeaderProps & { currentPath: string }) {
  return (
    <header className="hidden xl:contents">
      <p className="bg-strip-bg py-2 text-center text-caption text-strip-fg">
        가상 쇼핑 체험 · 결제와 배송은 실제로 일어나지 않아요
      </p>
      <div className="bg-surface">
        <div className={cx(CONSUMER_CONTAINER_CLASS, 'flex items-center justify-end gap-3 pt-2')}>
          {nickname && <span className="text-body-sm-strong text-fg">{nickname} 님</span>}
          <Link to={ROUTES.myPage.path} className={HEADER_UTIL_LINK_CLASS}>
            마이페이지
          </Link>
          <button type="button" onClick={onLogout} className={HEADER_UTIL_LINK_CLASS}>
            로그아웃
          </button>
        </div>
      </div>
      <div {...STICKY_HEADER_PROPS} className={STICKY_BAR_CLASS}>
        <div
          className={cx(
            CONSUMER_CONTAINER_CLASS,
            'grid grid-cols-[1fr_auto_1fr] items-center gap-6 py-3',
          )}
        >
          <Link
            to={ROUTES.consumerHome.path}
            className={cx('shrink-0 justify-self-start rounded-xs', FOCUS_RING)}
          >
            <Logo variant="horizontal" className="h-10 w-36.5" />
          </Link>
          {/* 검색어가 바뀌면 입력칸을 새로 만들어 입력 중이던 글자 대신 지금 검색어를 보여 준다. */}
          <SearchField
            key={searchKeyword ?? ''}
            keyword={searchKeyword}
            onSubmit={onSearchSubmit}
            className={DESKTOP_SEARCH_WIDTH_CLASS}
          />
          <CartButton
            cartCount={cartCount}
            onOpenCart={onOpenCart}
            className="justify-self-end"
            size="desktop"
          />
        </div>
        <div className={cx(CONSUMER_CONTAINER_CLASS, 'flex items-center gap-7')}>
          <CategoryMenu
            categories={categories}
            loadState={categoryLoad}
            preview={categoryMenuPreview}
          />
          <nav aria-label={CONSUMER_MENU_LABEL}>
            <ul className="flex items-center gap-7">
              <li>
                <NavItem to={ROUTES.consumerHome.path} currentPath={currentPath} label="홈" />
              </li>
              <li>
                <NavItem to={ROUTES.shop.path} currentPath={currentPath} label="장보기" />
              </li>
              <li>
                <NavItem
                  to={ROUTES.worldCup.path}
                  currentPath={currentPath}
                  label={WORLD_CUP_LABEL.desktop}
                />
              </li>
            </ul>
          </nav>
        </div>
      </div>
    </header>
  );
}

type MobileSheet = 'search' | 'category';

/**
 * 모바일 헤더(Header/Consumer Mobile 93:88, 390 기준·최소 360). 메뉴 이동은 하단 탭이 맡는다.
 * 소비자 레이아웃 밖에서 모바일 헤더만 그리는 화면(내 정보 수정 모바일 199:2247)도 쓴다.
 * 고정 줄: 로고 … [카테고리][검색][장바구니](ROC-341, Figma 93:88의 category). 카테고리 버튼은 검색 버튼과 같은 크기·색이다.
 */
export function ConsumerMobileHeader({
  cartCount,
  onOpenCart,
  searchKeyword,
  onSearchSubmit,
  categories = [],
  categoryLoad,
  isMobileSearchPreview = false,
  isMobileCategoryPreview = false,
}: ConsumerHeaderProps) {
  // 검색과 카테고리 전체 화면은 둘 다 화면 전체를 덮으므로 동시에 열리지 않게 하나의 상태로 둔다.
  const [openSheet, setOpenSheet] = useState<MobileSheet | null>(
    isMobileSearchPreview ? 'search' : isMobileCategoryPreview ? 'category' : null,
  );
  const isSearchOpen = openSheet === 'search';
  const isCategoryOpen = openSheet === 'category';
  const closeSheet = () => setOpenSheet(null);

  return (
    <header className="contents xl:hidden">
      <p className="bg-strip-bg px-4 py-1.5 text-center text-caption text-strip-fg">
        가상 쇼핑 · 결제·배송은 실제로 없어요
      </p>
      {/* 스크롤하면 안내 띠는 올라가고 로고·카테고리·검색·장바구니 줄만 위에 고정된다. 모바일 검색·카테고리 시트도 이 안에서 연다. */}
      <div {...STICKY_HEADER_PROPS} className={STICKY_BAR_CLASS}>
        <div className="flex items-center gap-3 px-4 py-2.5">
          <Link
            to={ROUTES.consumerHome.path}
            className={cx('mr-auto flex min-w-0 items-center gap-3 rounded-xs', FOCUS_RING)}
          >
            <Logo variant="symbol" alt="" className="size-7" />
            <span className="text-h3 text-fg">내일의 장</span>
          </Link>
          <button
            type="button"
            aria-label="카테고리"
            onClick={() => setOpenSheet('category')}
            className={cx(ICON_BUTTON_CLASS, 'text-fg')}
          >
            <Icon name="menu" />
          </button>
          <button
            type="button"
            aria-label="상품 검색"
            onClick={() => setOpenSheet('search')}
            className={cx(ICON_BUTTON_CLASS, 'text-fg')}
          >
            <Icon name="search" />
          </button>
          <CartButton cartCount={cartCount} onOpenCart={onOpenCart} size="mobile" />
        </div>
        {/* 닫힐 때 퇴장 애니메이션이 끝나기 전까지 시트를 그대로 그린다(ROC-277). */}
        <ExitPresence show={isSearchOpen}>
          {isSearchOpen && (
            <MobileSearchSheet
              keyword={searchKeyword}
              onSubmit={(keyword) => {
                closeSheet();
                onSearchSubmit?.(keyword);
              }}
              onClose={closeSheet}
            />
          )}
        </ExitPresence>
        <ExitPresence show={isCategoryOpen}>
          {isCategoryOpen && (
            <CategorySheet categories={categories} loadState={categoryLoad} onClose={closeSheet} />
          )}
        </ExitPresence>
      </div>
    </header>
  );
}

/**
 * 소비자 화면 상단. 1280px 이상은 데스크톱 헤더, 그보다 좁으면 모바일 헤더를 보여 준다(랜딩과 같은 기준).
 * 검색·장바구니·로그아웃은 콜백으로 연다. 카테고리 펼침 메뉴는 헤더 안에서 동작하고 분류만 받는다.
 */
export function ConsumerHeader({
  activePath,
  ...props
}: ConsumerHeaderProps & { activePath?: string }) {
  const currentPath = useCurrentMenuPath(activePath);
  return (
    <>
      <DesktopHeader currentPath={currentPath} {...props} />
      <ConsumerMobileHeader {...props} />
    </>
  );
}
