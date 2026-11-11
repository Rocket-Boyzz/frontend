import { cx, HEADER_UTIL_LINK_CLASS } from '../components/ui/classNames';

interface HeaderLogoutButtonProps {
  onLogout: () => void;
}

/**
 * 기업·운영자 헤더의 로그아웃 버튼(ROC-30).
 * 모양은 Figma Header/Business(30:109)·Header/Admin(141:111) util 줄의 "로그아웃"(Body/Small, text/sub)과 같다.
 * 좁은 모바일 헤더에서 글자가 줄바꿈되거나 줄어들지 않게 한 줄로 고정한다.
 */
export function HeaderLogoutButton({ onLogout }: HeaderLogoutButtonProps) {
  return (
    <button
      type="button"
      onClick={onLogout}
      className={cx(HEADER_UTIL_LINK_CLASS, 'shrink-0 whitespace-nowrap')}
    >
      로그아웃
    </button>
  );
}
