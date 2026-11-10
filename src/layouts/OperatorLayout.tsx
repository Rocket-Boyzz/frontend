import type { ReactNode } from 'react';
import { Outlet } from 'react-router';
import { ROUTES } from '../routes/paths';
import { AppHeader, type HeaderMenu } from './AppHeader';
import { HeaderLogoutButton } from './HeaderLogoutButton';

const OPERATOR_MENU: HeaderMenu = {
  label: '운영자 메뉴',
  items: [
    { label: '운영자 페이지', to: ROUTES.adminHome.path },
    { label: '장보기', to: ROUTES.shop.path },
  ],
};

interface OperatorLayoutProps {
  /** 로그아웃 버튼. 넘기면 헤더 오른쪽에 로그아웃 버튼을 둔다(ROC-30). */
  onLogout?: () => void;
  children?: ReactNode;
}

export function OperatorLayout({ onLogout, children }: OperatorLayoutProps) {
  return (
    <div className="min-h-screen bg-bg text-fg">
      <AppHeader
        homePath={ROUTES.adminHome.path}
        menu={OPERATOR_MENU}
        extra={onLogout && <HeaderLogoutButton onLogout={onLogout} />}
      />
      {children ?? <Outlet />}
    </div>
  );
}
