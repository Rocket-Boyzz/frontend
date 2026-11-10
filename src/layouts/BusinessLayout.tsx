import type { ReactNode } from 'react';
import { Outlet } from 'react-router';
import { ROUTES } from '../routes/paths';
import { AppHeader, type HeaderMenu } from './AppHeader';
import { HeaderLogoutButton } from './HeaderLogoutButton';

const BUSINESS_MENU: HeaderMenu = {
  label: '기업 메뉴',
  items: [
    { label: '관리자 페이지', to: ROUTES.bizAdmin.path },
    { label: '상품 생성 도우미', to: ROUTES.bizCreate.path },
  ],
};

interface BusinessLayoutProps {
  /** 로그아웃 버튼. 넘기면 헤더 오른쪽에 로그아웃 버튼을 둔다(ROC-30). */
  onLogout?: () => void;
  children?: ReactNode;
}

export function BusinessLayout({ onLogout, children }: BusinessLayoutProps) {
  return (
    <div className="min-h-screen bg-bg text-fg">
      <AppHeader
        homePath={ROUTES.bizAdmin.path}
        menu={BUSINESS_MENU}
        extra={onLogout && <HeaderLogoutButton onLogout={onLogout} />}
      />
      {children ?? <Outlet />}
    </div>
  );
}
