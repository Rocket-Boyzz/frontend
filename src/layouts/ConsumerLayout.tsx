import type { ReactNode } from 'react';
import { Outlet } from 'react-router';
import { ConsumerHeader, type ConsumerHeaderProps } from '../components/consumer/ConsumerHeader';
import {
  CONSUMER_TAB_BAR_SPACER_CLASS,
  ConsumerTabBar,
} from '../components/consumer/ConsumerTabBar';

interface ConsumerLayoutProps {
  /** 헤더에 넘길 사용자·장바구니 정보와 콜백. 연결은 ROC-30(로그아웃)·ROC-35(검색·카테고리 메뉴)·ROC-38(장바구니 배지·버튼)로 모두 RoleLayout이 한다. */
  header?: ConsumerHeaderProps;
  /**
   * 현재 메뉴 표시 기준 주소. 없으면 라우터의 지금 주소를 쓴다(실제 라우트는 비워 둔다).
   * 화면 상태 미리보기처럼 실제 화면 주소가 아닌 곳에서 그릴 때만 넘긴다.
   */
  activePath?: string;
  children?: ReactNode;
}

/*
 * 화면이 모바일 하단 고정 바를 자체로 그리면(OWN_MOBILE_BOTTOM_BAR_ATTRIBUTE가 붙은 요소가 있으면)
 * 1280px 미만에서 레이아웃의 하단 탭을 숨긴다. 모바일 헤더와 데스크톱 헤더는 어느 화면이나 같게 그대로 둔다(ROC-340).
 * 속성 이름은 consumerMenu.ts의 OWN_MOBILE_BOTTOM_BAR_ATTRIBUTE와 같아야 한다(Tailwind가 클래스 문자열을 그대로 읽는다).
 */
const MOBILE_TAB_BAR_HIDDEN_CLASS =
  'max-xl:group-has-[[data-own-mobile-bottom-bar]]/consumer:hidden';

/**
 * 소비자 화면 레이아웃: 소비자 헤더(데스크톱 Header/Consumer, 모바일 Header/Consumer Mobile) + 본문 + 모바일 하단 탭.
 * 헤더는 스크롤해도 로고·(모바일은 카테고리)·검색·장바구니(와 데스크톱 메뉴) 줄이 위에 고정된다(ROC-336).
 * data-consumer-layout은 index.css가 고정 헤더·모바일 하단 고정 바만큼 scroll-padding을 거는 기준이다(WCAG 2.4.11).
 */
export function ConsumerLayout({ header, activePath, children }: ConsumerLayoutProps) {
  return (
    <div data-consumer-layout="" className="group/consumer min-h-screen bg-bg text-fg">
      <ConsumerHeader {...header} activePath={activePath} />
      {children ?? <Outlet />}
      <div className={MOBILE_TAB_BAR_HIDDEN_CLASS}>
        <div aria-hidden="true" className={`${CONSUMER_TAB_BAR_SPACER_CLASS} xl:hidden`} />
        <ConsumerTabBar activePath={activePath} />
      </div>
    </div>
  );
}
