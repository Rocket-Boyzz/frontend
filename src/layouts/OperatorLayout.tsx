import type { ReactNode } from 'react';
import { Outlet } from 'react-router';
import { ROUTES } from '../routes/paths';
import { BackofficeHeader, type BackofficeMenu } from './BackofficeHeader';

/*
 * Figma Header/Admin의 "상품 월드컵"(확장 기능)은 넣지 않는다(ROC-272 결정). "장보기"(진열 확인)는 /shop 라우트가 있어 넣는다.
 */
const OPERATOR_MENU: BackofficeMenu = {
  label: '운영자 메뉴',
  items: [
    { label: '운영자 페이지', to: ROUTES.adminHome.path },
    { label: '장보기', to: ROUTES.shop.path },
  ],
};

interface OperatorLayoutProps {
  /** 헤더에 보일 운영자 아이디. 없으면 이름 자리를 비운다. */
  operatorName?: string;
  /** 로그아웃 버튼. 넘기면 헤더에 로그아웃 버튼을 둔다(ROC-30). */
  onLogout?: () => void;
  children?: ReactNode;
}

/** 운영자 화면 레이아웃: 운영자 헤더(Header/Admin 141:104). 운영자 화면은 데스크톱 전용이라 모바일 하단 탭은 없다. */
export function OperatorLayout({ operatorName, onLogout, children }: OperatorLayoutProps) {
  return (
    <div className="min-h-screen bg-bg text-fg">
      <BackofficeHeader
        homePath={ROUTES.adminHome.path}
        role={{ label: '운영자', tone: 'err' }}
        userName={operatorName}
        menu={OPERATOR_MENU}
        onLogout={onLogout}
      />
      {children ?? <Outlet />}
    </div>
  );
}
