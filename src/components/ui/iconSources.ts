import bulbIcon from './icons/22/bulb.svg';
import chartIcon from './icons/22/chart.svg';
import trophyTabIcon from './icons/22/trophy.svg';
import backIcon from './icons/24/back.svg';
import cartEmptyIcon from './icons/24/cart-empty.svg';
import cartFilledIcon from './icons/24/cart-filled.svg';
import cartIcon from './icons/24/cart.svg';
import closeIcon from './icons/24/close.svg';
import homeIcon from './icons/24/home.svg';
import menuIcon from './icons/24/menu.svg';
import nextIcon from './icons/24/next.svg';
import searchIcon from './icons/24/search.svg';
import trashIcon from './icons/24/trash.svg';
import trophyIcon from './icons/24/trophy.svg';
import userIcon from './icons/24/user.svg';

/** Figma Icon/*(92:55~92:83, Trash 634:138, Cart-empty·Cart-filled ROC-280) 원본 SVG */
export const ICON_SOURCES = {
  search: searchIcon,
  cart: cartIcon,
  user: userIcon,
  home: homeIcon,
  menu: menuIcon,
  trophy: trophyIcon,
  back: backIcon,
  next: nextIcon,
  close: closeIcon,
  trash: trashIcon,
  // 헤더 장바구니 버튼 전용. 담긴 상품 0개는 빈 바구니, 1개 이상은 물건이 담겨 바구니가 찬 모양이다.
  cartEmpty: cartEmptyIcon,
  cartFilled: cartFilledIcon,
} as const;

export type IconName = keyof typeof ICON_SOURCES;

export const ICON_NAMES = Object.keys(ICON_SOURCES) as IconName[];

/**
 * Figma Tab Bar/Business(48:288)의 22×22 아이콘 원본 SVG(관리자 48:264, 상품 생성 도우미 48:268, 월드컵 48:272).
 * Icon/* 24px 세트(Foundations)에는 없어 ICON_NAMES에는 넣지 않고, 하단 탭에서만 쓴다.
 * 월드컵 탭 아이콘은 24px trophy와 모양·크기가 달라(22px, 선 색 text/caption) 이름을 trophyTab으로 따로 둔다.
 */
export const TAB_ICON_SOURCES = {
  chart: chartIcon,
  bulb: bulbIcon,
  trophyTab: trophyTabIcon,
} as const;

export type TabIconName = keyof typeof TAB_ICON_SOURCES;
