import type { ReactNode } from 'react';
import { Outlet } from 'react-router';
import { ROUTES } from '../routes/paths';
import { AppHeader, type HeaderMenu } from './AppHeader';

const OPERATOR_MENU: HeaderMenu = {
  label: '운영자 메뉴',
  items: [
    { label: '운영자 페이지', to: ROUTES.adminHome.path },
    { label: '장보기', to: ROUTES.shop.path },
  ],
};

interface OperatorLayoutProps {
  children?: ReactNode;
}

export function OperatorLayout({ children }: OperatorLayoutProps) {
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <AppHeader homePath={ROUTES.adminHome.path} menu={OPERATOR_MENU} />
      {children ?? <Outlet />}
    </div>
  );
}
