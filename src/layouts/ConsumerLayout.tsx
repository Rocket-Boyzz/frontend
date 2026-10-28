import type { ReactNode } from 'react';
import { Outlet } from 'react-router';
import { ROUTES } from '../routes/paths';
import { AppHeader, type HeaderMenu } from './AppHeader';

const CONSUMER_MENU: HeaderMenu = {
  label: '소비자 메뉴',
  items: [
    { label: '홈', to: ROUTES.consumerHome.path },
    { label: '장보기', to: ROUTES.shop.path },
    { label: '마이페이지', to: ROUTES.myPage.path },
  ],
};

interface ConsumerLayoutProps {
  children?: ReactNode;
}

export function ConsumerLayout({ children }: ConsumerLayoutProps) {
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <AppHeader
        homePath={ROUTES.consumerHome.path}
        menu={CONSUMER_MENU}
        extra={
          // 장바구니는 모달(SCR-008~010)로 열 예정이라 라우트가 없다. 지금은 자리만 둔다.
          <button type="button" disabled className="text-sm text-stone-400">
            장바구니
          </button>
        }
      />
      {children ?? <Outlet />}
    </div>
  );
}
