import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router';

export interface HeaderMenuItem {
  label: string;
  to: string;
}

export interface HeaderMenu {
  /** 스크린 리더가 읽는 메뉴 이름. 역할별로 구분한다. */
  label: string;
  items: readonly HeaderMenuItem[];
}

interface AppHeaderProps {
  homePath: string;
  menu?: HeaderMenu;
  /** 메뉴 오른쪽에 두는 추가 요소(장바구니 등). */
  extra?: ReactNode;
}

/**
 * 레이아웃 공통 상단 영역. 지금은 임시 구조에 토큰 색·글자만 입혔다.
 * Figma 헤더(Header/Consumer·Business·Admin, Tab Bar)의 로고·검색·장바구니·카테고리는 각 화면 Task에서 퍼블리싱한다.
 * 좁은 화면에서 가로로 넘치지 않도록 줄을 바꾼다.
 */
export function AppHeader({ homePath, menu, extra }: AppHeaderProps) {
  return (
    <header className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line bg-surface px-6 py-3">
      <Link to={homePath} className="text-panel whitespace-nowrap text-fg">
        내일의 장
      </Link>
      {menu && (
        <nav aria-label={menu.label}>
          <ul className="flex flex-wrap gap-x-4 gap-y-1">
            {menu.items.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  // hover 규칙 4번(글자 링크는 글자색을 한 단계 진하게). 현재 메뉴는 굵게 표시한다.
                  className="text-body whitespace-nowrap text-sub hover:text-fg aria-[current=page]:text-body-strong aria-[current=page]:text-fg"
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      )}
      {extra && <div className="ml-auto">{extra}</div>}
    </header>
  );
}
