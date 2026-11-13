import type { ReactNode } from 'react';
import { Outlet } from 'react-router';
import { ROUTES } from '../routes/paths';
import { BackofficeHeader } from './BackofficeHeader';
import { BUSINESS_MENU_ITEMS, BUSINESS_MENU_LABEL } from './businessMenu';
import { BUSINESS_TAB_BAR_SPACER_CLASS, BusinessTabBar } from './BusinessTabBar';

const BUSINESS_MENU = { label: BUSINESS_MENU_LABEL, items: BUSINESS_MENU_ITEMS };

interface BusinessLayoutProps {
  /** 헤더에 보일 회사명. 없으면 이름 자리를 비운다. */
  companyName?: string;
  /** 로그아웃 버튼. 넘기면 헤더에 로그아웃 버튼을 둔다(ROC-30). */
  onLogout?: () => void;
  children?: ReactNode;
}

/** 기업 화면 레이아웃: 기업 헤더(데스크톱 Header/Business, 모바일 Header/Mobile) + 본문 + 모바일 하단 탭. */
export function BusinessLayout({ companyName, onLogout, children }: BusinessLayoutProps) {
  return (
    <div className="min-h-screen bg-bg text-fg">
      <BackofficeHeader
        homePath={ROUTES.bizAdmin.path}
        role={{ label: '기업', tone: 'ink' }}
        userName={companyName}
        menu={BUSINESS_MENU}
        hasTabBar
        onLogout={onLogout}
      />
      {children ?? <Outlet />}
      <div aria-hidden="true" className={`${BUSINESS_TAB_BAR_SPACER_CLASS} xl:hidden`} />
      <BusinessTabBar />
    </div>
  );
}
