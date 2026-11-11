import type { ReactNode } from 'react';
import { TabChip } from '../../components/ui';
import { ROUTES } from '../../routes/paths';
import { useDocumentTitle } from '../../routes/useDocumentTitle';
import { withParticle } from '../../utils/koreanParticle';
import { BIZ_ADMIN_TABS, type BizAdminTab } from './bizAdminTabs';

export interface BizAdminPageProps {
  /** 로그인한 기업 이름. 새로고침 복원처럼 이름이 없으면 "우리 회사"로 쓴다. */
  companyName?: string;
  tab: BizAdminTab;
  onTabChange: (tab: BizAdminTab) => void;
  /** 고른 탭의 내용. */
  children: ReactNode;
}

/**
 * 기업 관리자 페이지 틀(SCR-016·023, Figma 116:1935). 제목·안내 문구와 탭을 두고 탭 내용을 아래에 그린다.
 * 모바일(123:2363)은 제목을 H2로 줄이고 안내 문구를 숨긴다.
 */
export function BizAdminPage({ companyName, tab, onTabChange, children }: BizAdminPageProps) {
  const currentTab = BIZ_ADMIN_TABS.find((item) => item.tab === tab);
  const screenId = currentTab?.screenId;
  // 탭마다 SCR-ID가 다른 화면이라 탭 이름을 제목에 붙인다.
  useDocumentTitle(currentTab && `${currentTab.label} · ${ROUTES.bizAdmin.screenName}`);
  const owner = withParticle(companyName || '우리 회사', '이', '가');

  return (
    <main
      data-screen-id={screenId}
      className="mx-auto flex w-full max-w-360 flex-col gap-3.5 px-4 pt-4 pb-6 xl:gap-5 xl:px-36 xl:pt-8 xl:pb-16"
    >
      <div className="flex flex-col gap-1">
        <h1 className="text-h2 text-fg xl:text-h1">{ROUTES.bizAdmin.screenName}</h1>
        <p className="text-body-sm text-sub max-xl:hidden">
          {owner} 등록한 상품과 그 데이터만 보입니다. 다른 기업의 정보는 볼 수 없습니다.
        </p>
      </div>
      <div
        role="group"
        aria-label="기업 관리자 메뉴"
        className="scrollbar-none flex gap-2 overflow-x-auto xl:flex-wrap xl:overflow-visible"
      >
        {BIZ_ADMIN_TABS.map((item) => (
          <TabChip key={item.tab} selected={item.tab === tab} onClick={() => onTabChange(item.tab)}>
            {item.label}
          </TabChip>
        ))}
      </div>
      {children}
    </main>
  );
}
