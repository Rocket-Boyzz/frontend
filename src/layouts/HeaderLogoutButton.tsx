import { HEADER_UTIL_LINK_CLASS } from '../components/ui/classNames';

interface HeaderLogoutButtonProps {
  onLogout: () => void;
}

/**
 * 기업·운영자 헤더의 로그아웃 버튼(ROC-30).
 * 모양은 Figma Header/Business(30:109)·Header/Admin(141:111) util 줄의 "로그아웃"(Body/Small, text/sub)과 같다.
 * 헤더 자체(util 줄의 역할 표시·이름, 로고)는 아직 임시 구조라 메뉴 오른쪽에 둔다(AppHeader extra).
 */
export function HeaderLogoutButton({ onLogout }: HeaderLogoutButtonProps) {
  return (
    <button type="button" onClick={onLogout} className={HEADER_UTIL_LINK_CLASS}>
      로그아웃
    </button>
  );
}
