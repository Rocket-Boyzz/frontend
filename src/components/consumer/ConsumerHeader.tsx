import { useState } from 'react';
import { Link } from 'react-router';
import type { CategoryItem } from '../../pages/biz/productCreateTypes';
import type { CategoryLoadState } from '../shop/categoryLoadState';
import { ROUTES } from '../../routes/paths';
import { Icon, Logo } from '../ui';
import { cx, FOCUS_RING, HEADER_UTIL_LINK_CLASS } from '../ui/classNames';
import { CategoryMenu, type CategoryMenuProps } from './CategoryMenu';
import { CONSUMER_CONTAINER_CLASS, CONSUMER_MENU_LABEL, WORLD_CUP_LABEL } from './consumerMenu';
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
  /** 데스크톱 '카테고리' 펼침 메뉴의 분류(GET /categories의 items). 없으면 빈 메뉴가 열린다. */
  categories?: readonly CategoryItem[];
  /** 분류 목록 조회 상태. 불러오는 중·실패일 때 카테고리 메뉴 안에 보여 준다(ROC-36). */
  categoryLoad?: CategoryLoadState;
  /** 화면 상태 미리보기용: 카테고리 메뉴를 열린 채로 그린다. */
  categoryMenuPreview?: CategoryMenuProps['preview'];
  /** 화면 상태 미리보기용: 모바일 검색 전체 화면을 열린 채로 그린다. */
  isMobileSearchPreview?: boolean;
}

// 현재 메뉴는 포인트 밑줄 3px(Nav Item 30:97). 다른 메뉴는 밑줄이 없어 Figma처럼 높이가 3px 작다.
const NAV_ITEM_CLASS = cx(
  'block py-2 text-nav whitespace-nowrap text-sub hover:text-fg',
  'aria-[current=page]:border-b-3 aria-[current=page]:border-point aria-[current=page]:text-fg',
  FOCUS_RING,
);

/** 데스크톱 검색창 고정 너비 480(Header/Consumer search 93:64). 헤더 내용 열(1152) 안에서 로고와 장바구니 사이에 놓는다. */
const DESKTOP_SEARCH_WIDTH_CLASS = 'w-120 shrink-0';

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

interface CartButtonProps {
  cartCount?: number;
  onOpenCart?: () => void;
  className?: string;
}

function CartButton({ cartCount = 0, onOpenCart, className }: CartButtonProps) {
  const hasItems = cartCount > 0;
  return (
    <button
      type="button"
      aria-label={hasItems ? `장바구니, ${cartCount}개 담김` : '장바구니'}
      onClick={onOpenCart}
      // hover 규칙 2(흰 바탕 조작 요소 → bg/sunken).
      className={cx('flex shrink-0 items-center rounded-xs hover:bg-sunk', FOCUS_RING, className)}
    >
      <Icon name="cart" className="text-fg" />
      {hasItems && (
        <span
          aria-hidden="true"
          className="rounded-full bg-point px-1.5 py-0.5 text-badge text-on-point"
        >
          {cartCount}
        </span>
      )}
    </button>
  );
}

/**
 * 데스크톱 헤더(Header/Consumer 93:52, 1440 기준). 안내 띠·흰 바탕은 화면 전체 너비를 쓰고,
 * 오른쪽 링크·로고·검색·장바구니·메뉴 줄의 내용은 본문과 같은 가운데 1152 열(CONSUMER_CONTAINER_CLASS)에 모은다.
 * 각 줄이 열을 가운데에 두려면 가로 자동 여백이 먹도록 헤더를 block으로 둔다(flex-col이면 줄 너비가 내용만큼 줄어든다).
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
    <header className="hidden border-b border-line3 bg-surface xl:block">
      <p className="bg-strip-bg py-2 text-center text-caption text-strip-fg">
        가상 쇼핑 체험 · 결제와 배송은 실제로 일어나지 않아요
      </p>
      <div className={cx(CONSUMER_CONTAINER_CLASS, 'flex items-center justify-end gap-3 pt-2')}>
        {nickname && <span className="text-body-sm-strong text-fg">{nickname} 님</span>}
        <Link to={ROUTES.myPage.path} className={HEADER_UTIL_LINK_CLASS}>
          마이페이지
        </Link>
        <button type="button" onClick={onLogout} className={HEADER_UTIL_LINK_CLASS}>
          로그아웃
        </button>
      </div>
      <div className={cx(CONSUMER_CONTAINER_CLASS, 'flex items-center justify-between gap-6 py-3')}>
        <Link to={ROUTES.consumerHome.path} className={cx('shrink-0 rounded-xs', FOCUS_RING)}>
          <Logo variant="horizontal" className="h-10 w-36.5" />
        </Link>
        {/* 검색어가 바뀌면 입력칸을 새로 만들어 입력 중이던 글자 대신 지금 검색어를 보여 준다. */}
        <SearchField
          key={searchKeyword ?? ''}
          keyword={searchKeyword}
          onSubmit={onSearchSubmit}
          className={DESKTOP_SEARCH_WIDTH_CLASS}
        />
        <CartButton cartCount={cartCount} onOpenCart={onOpenCart} className="gap-1" />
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
    </header>
  );
}

/**
 * 모바일 헤더(Header/Consumer Mobile 93:88, 390 기준·최소 360). 메뉴 이동은 하단 탭이 맡는다.
 * 소비자 레이아웃 밖에서 모바일 헤더만 그리는 화면(내 정보 수정 모바일 199:2247)도 쓴다.
 */
export function ConsumerMobileHeader({
  cartCount,
  onOpenCart,
  searchKeyword,
  onSearchSubmit,
  isMobileSearchPreview = false,
}: ConsumerHeaderProps) {
  const [isSearchOpen, setIsSearchOpen] = useState(isMobileSearchPreview);

  return (
    <header className="border-b border-line3 bg-surface xl:hidden">
      <p className="bg-strip-bg px-4 py-1.5 text-center text-caption text-strip-fg">
        가상 쇼핑 · 결제·배송은 실제로 없어요
      </p>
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
          aria-label="상품 검색"
          onClick={() => setIsSearchOpen(true)}
          className={cx('flex shrink-0 rounded-xs hover:bg-sunk', FOCUS_RING)}
        >
          <Icon name="search" className="text-fg" />
        </button>
        <CartButton cartCount={cartCount} onOpenCart={onOpenCart} className="gap-0.5" />
      </div>
      {isSearchOpen && (
        <MobileSearchSheet
          keyword={searchKeyword}
          onSubmit={(keyword) => {
            setIsSearchOpen(false);
            onSearchSubmit?.(keyword);
          }}
          onClose={() => setIsSearchOpen(false)}
        />
      )}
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
