import { useLocation } from 'react-router';

/**
 * 메뉴 주소가 지금 주소와 같거나 그 아래 주소이면 현재 메뉴다(NavLink 기본 판단과 같다).
 * 예: /shop 메뉴는 /shop, /shop/products/1에서 현재 메뉴다.
 */
export function isCurrentMenu(menuPath: string, currentPath: string): boolean {
  return currentPath === menuPath || currentPath.startsWith(`${menuPath}/`);
}

/**
 * 현재 메뉴를 고르는 기준 주소. activePath를 주면 그것을, 없으면 라우터의 지금 주소를 쓴다.
 * activePath는 화면 상태 미리보기(/__dev/screens/...)처럼 실제 화면 주소가 아닌 곳에서 그릴 때 쓴다.
 * 미리보기 안에서 <Routes location>으로 주소를 바꾸면 상위 라우트 주소와 맞지 않아 react-router가 오류를 낸다.
 */
export function useCurrentMenuPath(activePath?: string): string {
  const { pathname } = useLocation();
  return activePath ?? pathname;
}
