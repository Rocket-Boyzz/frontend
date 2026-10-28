import type { ReactNode } from 'react';
import { Outlet } from 'react-router';
import { ROUTES } from '../routes/paths';
import { AppHeader } from './AppHeader';

interface PublicLayoutProps {
  /** 지정하지 않으면 하위 라우트(`<Outlet>`)를 그린다. */
  children?: ReactNode;
}

/** 비회원 화면(소개·인증)과 가입 중 추가 정보 화면의 레이아웃. */
export function PublicLayout({ children }: PublicLayoutProps) {
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <AppHeader homePath={ROUTES.landing.path} />
      {children ?? <Outlet />}
    </div>
  );
}
