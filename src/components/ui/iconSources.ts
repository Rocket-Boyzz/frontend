import backIcon from './icons/24/back.svg';
import cartIcon from './icons/24/cart.svg';
import closeIcon from './icons/24/close.svg';
import homeIcon from './icons/24/home.svg';
import menuIcon from './icons/24/menu.svg';
import nextIcon from './icons/24/next.svg';
import searchIcon from './icons/24/search.svg';
import trashIcon from './icons/24/trash.svg';
import trophyIcon from './icons/24/trophy.svg';
import userIcon from './icons/24/user.svg';

/** Figma Icon/*(92:55~92:83, Trash 634:138) 원본 SVG */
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
} as const;

export type IconName = keyof typeof ICON_SOURCES;

export const ICON_NAMES = Object.keys(ICON_SOURCES) as IconName[];
