import type { ReactNode } from 'react';
import { Outlet } from 'react-router';
import { ROUTES } from '../routes/paths';
import { AppHeader, type HeaderMenu } from './AppHeader';

const BUSINESS_MENU: HeaderMenu = {
  label: '기업 메뉴',
  items: [
    { label: '관리자 페이지', to: ROUTES.bizAdmin.path },
    { label: '상품 생성 도우미', to: ROUTES.bizCreate.path },
  ],
};

interface BusinessLayoutProps {
  children?: ReactNode;
}

export function BusinessLayout({ children }: BusinessLayoutProps) {
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <AppHeader homePath={ROUTES.bizAdmin.path} menu={BUSINESS_MENU} />
      {children ?? <Outlet />}
    </div>
  );
}
