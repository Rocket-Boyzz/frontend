import { type FormEvent, useRef } from 'react';
import { Link } from 'react-router';
import type { CategoryItem } from '../../pages/biz/productCreateTypes';
import { ROUTES } from '../../routes/paths';
import { Icon, Logo } from '../ui';
import { cx, FOCUS_RING, HEADER_UTIL_LINK_CLASS } from '../ui/classNames';
import { CategoryMenu, type CategoryMenuProps } from './CategoryMenu';
import { CONSUMER_MENU_LABEL, WORLD_CUP_LABEL } from './consumerMenu';
import { isCurrentMenu, useCurrentMenuPath } from './useCurrentMenuPath';

/** 검색창 안내 문구(Header/Consumer 93:65). */
export const CONSUMER_SEARCH_PLACEHOLDER = '어떤 상품을 찾고 계신가요?';

export interface ConsumerHeaderProps {
  /** 사용자 닉네임. 있으면 "{닉네임} 님"으로 보여 준다. */
  nickname?: string;
  /** 장바구니에 담긴 상품 수. 1 이상이면 숫자 배지를 보여 준다. 장바구니 저장은 ROC-38. */
  cartCount?: number;
  /** 장바구니 버튼. 장바구니 모달은 ROC-37. */
  onOpenCart?: () => void;
  /** 로그아웃 버튼. 로그아웃 처리는 ROC-30. */
  onLogout?: () => void;
  /** 지금 검색 중인 검색어. 있으면 검색창에 채워 보여 준다(Figma 97:252). 바뀌면 입력 중인 글자를 이 값으로 바꾼다. */
  searchKeyword?: string;
  /** 데스크톱 검색창 제출. 앞뒤 공백을 지운 검색어를 넘긴다. 빈 검색어는 넘기지 않는다. */
  onSearchSubmit?: (keyword: string) => void;
  /** 모바일 검색 아이콘. Figma에 모바일 검색 화면이 없어 아직 연결하지 않았다(ROC-35 보고). */
  onOpenSearch?: () => void;
  /** 데스크톱 '카테고리' 펼침 메뉴의 분류(GET /categories의 items). 없으면 빈 메뉴가 열린다. */
  categories?: readonly CategoryItem[];
  /** 화면 상태 미리보기용: 카테고리 메뉴를 열린 채로 그린다. */
  categoryMenuPreview?: CategoryMenuProps['preview'];
}

// 현재 메뉴는 포인트 밑줄 3px(Nav Item 30:97). 다른 메뉴는 밑줄이 없어 Figma처럼 높이가 3px 작다.
const NAV_ITEM_CLASS = cx(
  'block py-2 text-nav whitespace-nowrap text-sub hover:text-fg',
  'aria-[current=page]:border-b-3 aria-[current=page]:border-point aria-[current=page]:text-fg',
  FOCUS_RING,
);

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

/** 데스크톱 헤더(Header/Consumer 93:52, 1440 기준). */
function DesktopHeader({
  currentPath,
  nickname,
  cartCount,
  onOpenCart,
  onLogout,
  searchKeyword,
  onSearchSubmit,
  categories = [],
  categoryMenuPreview,
}: ConsumerHeaderProps & { currentPath: string }) {
  const searchInputRef = useRef<HTMLInputElement>(null);

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = searchInputRef.current;
    const keyword = input?.value.trim() ?? '';
    if (!input || !keyword) {
      // 빈 검색어는 검색하지 않는다. 공백만 있던 칸은 비우고 다시 입력하게 포커스를 둔다.
      if (input) input.value = '';
      input?.focus();
      return;
    }
    onSearchSubmit?.(keyword);
  }

  return (
    <header className="hidden flex-col border-b border-line3 bg-surface xl:flex">
      <p className="bg-strip-bg py-2 text-center text-caption text-strip-fg">
        가상 쇼핑 체험 · 결제와 배송은 실제로 일어나지 않아요
      </p>
      <div className="flex items-center justify-end gap-3 px-12 pt-2">
        {nickname && <span className="text-body-sm-strong text-fg">{nickname} 님</span>}
        <Link to={ROUTES.myPage.path} className={HEADER_UTIL_LINK_CLASS}>
          마이페이지
        </Link>
        <button type="button" onClick={onLogout} className={HEADER_UTIL_LINK_CLASS}>
          로그아웃
        </button>
      </div>
      <div className="flex items-center gap-6 px-12 py-3">
        <Link to={ROUTES.consumerHome.path} className={cx('shrink-0 rounded-xs', FOCUS_RING)}>
          <Logo variant="horizontal" className="h-10 w-36.5" />
        </Link>
        <form
          // 검색어가 바뀌면 입력칸을 새로 만들어 입력 중이던 글자 대신 지금 검색어를 보여 준다.
          key={searchKeyword ?? ''}
          role="search"
          onSubmit={handleSearchSubmit}
          className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-full border-2 border-point bg-surface pr-2 pl-5 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary"
        >
          <input
            ref={searchInputRef}
            type="text"
            enterKeyHint="search"
            name="keyword"
            defaultValue={searchKeyword}
            aria-label="상품 검색"
            placeholder={CONSUMER_SEARCH_PLACEHOLDER}
            className="min-w-0 flex-1 bg-transparent text-body-lg text-fg outline-none placeholder:text-cap"
          />
          <button
            type="submit"
            aria-label="검색"
            // hover 규칙 1(action/primary-hover).
            className={cx(
              'flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary hover:bg-primary-d',
              FOCUS_RING,
            )}
          >
            <Icon name="search" />
          </button>
        </form>
        <CartButton cartCount={cartCount} onOpenCart={onOpenCart} className="gap-1" />
      </div>
      <div className="flex items-center gap-7 px-12">
        <CategoryMenu categories={categories} preview={categoryMenuPreview} />
        <nav aria-label={CONSUMER_MENU_LABEL}>
          <ul className="flex items-center gap-7">
            <li>
              <NavItem to={ROUTES.consumerHome.path} currentPath={currentPath} label="홈" />
            </li>
            <li>
              <NavItem to={ROUTES.shop.path} currentPath={currentPath} label="장보기" />
            </li>
            <li>
              {/* 신상 월드컵은 이동할 화면이 아직 없어(화면 흐름도에 없음) 랜딩처럼 글자만 둔다. */}
              <span className="block py-2 text-nav whitespace-nowrap text-sub">
                {WORLD_CUP_LABEL.desktop}
              </span>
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
export function ConsumerMobileHeader({ cartCount, onOpenCart, onOpenSearch }: ConsumerHeaderProps) {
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
          onClick={onOpenSearch}
          className={cx('flex shrink-0 rounded-xs hover:bg-sunk', FOCUS_RING)}
        >
          <Icon name="search" className="text-fg" />
        </button>
        <CartButton cartCount={cartCount} onOpenCart={onOpenCart} className="gap-0.5" />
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
