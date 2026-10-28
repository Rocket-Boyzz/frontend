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

/** 레이아웃 공통 상단 영역. 디자인은 Figma 스타일 작업에서 입힌다. */
export function AppHeader({ homePath, menu, extra }: AppHeaderProps) {
  return (
    <header className="flex items-center gap-6 border-b border-stone-200 bg-white px-6 py-3">
      <Link to={homePath} className="font-bold text-emerald-700">
        내일의 장
      </Link>
      {menu && (
        <nav aria-label={menu.label}>
          <ul className="flex gap-4 text-sm">
            {menu.items.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  className="text-stone-600 hover:text-stone-900 aria-[current=page]:font-semibold aria-[current=page]:text-stone-900"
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
