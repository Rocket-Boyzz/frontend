import disclosureIcon10 from './icons/10/disclosure.svg';
import chevDownIcon18 from './icons/18/chev-down.svg';
import closeIcon20 from './icons/20/close.svg';
import checkIcon14 from './icons/14/check.svg';
import backIcon16 from './icons/16/back.svg';
import checkIcon16 from './icons/16/check.svg';
import closeIcon16 from './icons/16/close.svg';
import dashIcon16 from './icons/16/dash.svg';
import chevDownIcon16 from './icons/16/chev-down.svg';
import menuIcon16 from './icons/16/menu.svg';
import nextIcon16 from './icons/16/next.svg';
import bulbIcon from './icons/22/bulb.svg';
import chartIcon from './icons/22/chart.svg';
import trophyTabIcon from './icons/22/trophy.svg';
import backIcon from './icons/24/back.svg';
import cartEmptyIcon from './icons/24/cart-empty.svg';
import cartFilledIcon from './icons/24/cart-filled.svg';
import cartIcon from './icons/24/cart.svg';
import checkIcon24 from './icons/24/check.svg';
import closeIcon from './icons/24/close.svg';
import homeIcon from './icons/24/home.svg';
import menuIcon from './icons/24/menu.svg';
import nextIcon from './icons/24/next.svg';
import searchIcon from './icons/24/search.svg';
import shoppingBagIcon from './icons/24/shopping-bag.svg';
import trashIcon from './icons/24/trash.svg';
import trophyIcon from './icons/24/trophy.svg';
import userIcon from './icons/24/user.svg';

/** Figma Icon/*(92:55~92:83, Trash 634:138, Cart-empty·Cart-filled ROC-280, Check ROC-276, Shopping-bag 911:233 ROC-336) 원본 SVG */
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
  check: checkIcon24,
  trash: trashIcon,
  // 헤더 장바구니 버튼 전용. 담긴 상품 0개는 빈 바구니, 1개 이상은 물건이 담겨 바구니가 찬 모양이다.
  cartEmpty: cartEmptyIcon,
  cartFilled: cartFilledIcon,
  // 소비자 하단 탭 '장보기' 전용. 햄버거(menu)는 카테고리 메뉴로, 카트는 헤더 장바구니로 오해돼 쇼핑백을 쓴다.
  shoppingBag: shoppingBagIcon,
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

/**
 * 24px 세트가 아닌 크기의 원본 SVG. Figma가 크기마다 선 굵기와 모양을 따로 그려 둔 것이라, 24px 원본을 줄여 쓰지 않고 그 크기 원본을 쓴다.
 * - back 16: Breadcrumb 93:182 / menu 16: SCR-006 icon/menu 246:2762 / next 16·chevDown 16: 글자 기호 ›·▾를 바꾼 아이콘. 16px 아이콘은 선 1.8로 통일(ROC-276)
 * - close 20: Modal/Confirm 30:125(선 2.2) / close 16·check 16·dash 16: Notice 아이콘(선 2.4)
 * - check 14: Step 29:54·Checkbox(선 2.4) / chevDown 18: Field Select(선 2)
 * - disclosure 10: SCR-018 "이 결과를 읽을 때" 접기 표시(채운 삼각형)
 * 선 색은 원본에 박힌 값이 아니라 글자색(currentColor)으로 칠한다.
 */
export const SIZED_ICON_SOURCES = {
  back: { 16: backIcon16 },
  next: { 16: nextIcon16 },
  menu: { 16: menuIcon16 },
  close: { 16: closeIcon16, 20: closeIcon20 },
  check: { 14: checkIcon14, 16: checkIcon16 },
  dash: { 16: dashIcon16 },
  chevDown: { 16: chevDownIcon16, 18: chevDownIcon18 },
  disclosure: { 10: disclosureIcon10 },
} as const;

export type SizedIconName = keyof typeof SIZED_ICON_SOURCES;

/** 이름별로 쓸 수 있는 크기(px). 24px 세트 아이콘(IconName)의 24px는 size를 생략해서 쓴다. */
export type SizedIconSize<Name extends SizedIconName> = keyof (typeof SIZED_ICON_SOURCES)[Name] &
  number;
