import type { ReactNode } from 'react';
import { Outlet } from 'react-router';
import { AppHeader } from './AppHeader';

interface ErrorLayoutProps {
  /** 로고를 눌렀을 때 갈 곳. */
  homePath: string;
  /** 지정하지 않으면 하위 라우트(`<Outlet>`)를 그린다. */
  children?: ReactNode;
}

/** 메뉴 없는 공통 오류 레이아웃. 404와, 프로필 미완성 소비자에게 보여 주는 접근 불가 안내에 쓴다. */
export function ErrorLayout({ homePath, children }: ErrorLayoutProps) {
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <AppHeader homePath={homePath} />
      {children ?? <Outlet />}
    </div>
  );
}
