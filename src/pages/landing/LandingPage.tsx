import { useState } from 'react';
import { Link } from 'react-router';
import { PublicHeader } from '../../components/brand/PublicHeader';
import { buttonClassName, Toast } from '../../components/ui';
import { ROUTES } from '../../routes/paths';
import { EmpathyMarquee } from './EmpathyMarquee';
import { HeroSection } from './HeroSection';
import { HowSection } from './HowSection';
import { LedgerSection } from './LedgerSection';
import { MegaFooter } from './MegaFooter';
import { ReasonSection } from './ReasonSection';

/** Figma SCR-001 로그아웃 후(201:3913) Toast 문구. */
export const LANDING_LOGGED_OUT_MESSAGE = '로그아웃했어요 · 다음에 또 만나요';

/*
 * Toast 위치. 데스크톱(201:3795)은 아래 48px, 모바일(201:3923)은 하단 고정 버튼(높이 81) 위로 아래 100px.
 * 공통 Toast 기본값(48px)은 데스크톱 값과 같고, 모바일은 이 화면의 하단 고정 버튼 때문에 달라 화면에서 지정한다.
 */
const LANDING_TOAST_PLACEMENT = 'inset-x-4 bottom-25 xl:bottom-12';

export interface LandingPageProps {
  /** 로그아웃 직후 진입이면 true. "로그아웃했어요" Toast를 띄운다(201:3795·201:3923). 로그아웃 연결은 LandingContainer(ROC-30). */
  showLoggedOutToast?: boolean;
}

/**
 * SCR-001 랜딩 v4 정식안(소비자 온보딩, 2026-11-14). 데스크톱 906:5948, 모바일 390 906:6481.
 * 핵심 메시지 "돈은 안 쓰고, 쇼핑의 만족감만 챙겨 간다". 위에서부터
 * 공개 헤더 → 첫 화면 → 공감 문장 띠 → 오늘의 지름 명분 → 짠테크 가계부 → 이용 방법 3장면 → 메가 푸터다.
 * 기업 소개 띠는 없고, 기업 서비스로 가는 길은 헤더와 바닥글의 "기업용 서비스" 링크(/biz)뿐이다(ROC-310·333).
 * 이 파일은 구역을 잇기만 한다. 구역마다 컴포넌트가 나뉘어 있고, 모션(ROC-334)도 구역 단위로 붙어 화면에 들어올 때 한 번 재생된다(useSeen).
 * 1280px 이상은 데스크톱 배치(내용 1152), 그보다 좁으면 모바일 배치 + 하단 고정 버튼이다.
 */
export function LandingPage({ showLoggedOutToast = false }: LandingPageProps) {
  const [isToastOpen, setIsToastOpen] = useState(showLoggedOutToast);

  return (
    <div data-screen-id="SCR-001" className="min-h-dvh bg-bg text-fg">
      <PublicHeader />
      <main>
        <HeroSection />
        <EmpathyMarquee />
        <ReasonSection />
        <LedgerSection />
        <HowSection />
      </main>
      <MegaFooter />
      {/* 모바일 하단 고정 버튼(906:6710) */}
      <div className="sticky bottom-0 z-10 border-t border-line bg-surface px-4 pt-3 pb-5 xl:hidden">
        <Link
          to={ROUTES.consumerLogin.path}
          className={buttonClassName({ variant: 'point', className: 'w-full' })}
        >
          0원으로 쇼핑 시작
        </Link>
      </div>
      <Toast
        open={isToastOpen}
        message={LANDING_LOGGED_OUT_MESSAGE}
        onClose={() => setIsToastOpen(false)}
        placementClassName={LANDING_TOAST_PLACEMENT}
      />
    </div>
  );
}
