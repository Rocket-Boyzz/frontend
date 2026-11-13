import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { tabChipClassName } from '../../components/ui';
import { ROUTES } from '../../routes/paths';
import { useDocumentTitle } from '../../routes/useDocumentTitle';
import { withParticle } from '../../utils/koreanParticle';
import { BIZ_ADMIN_TABS, type BizAdminTab, bizAdminTabPath } from './bizAdminTabs';

export interface BizAdminPageProps {
  /** 로그인한 기업 이름. 새로고침 복원처럼 이름이 없으면 "우리 회사"로 쓴다. */
  companyName?: string;
  tab: BizAdminTab;
  /**
   * 탭 링크의 주소. 탭을 고르면 주소(?tab=)가 바뀌므로 버튼이 아니라 링크다(WCAG 4.1.2).
   * 대시보드·AI 인사이트 사이에서 상품·기간 선택을 가져가는 주소는 쓰는 쪽이 만든다. 없으면 선택 없는 탭 주소다.
   */
  getTabPath?: (tab: BizAdminTab) => string;
  /** 고른 탭의 내용. */
  children: ReactNode;
}

/**
 * 기업 관리자 페이지 틀(SCR-016·023, Figma 116:1935). 제목·안내 문구와 탭을 두고 탭 내용을 아래에 그린다.
 * 모바일(123:2363)은 제목을 H2로 줄이고 안내 문구를 숨긴다.
 */
export function BizAdminPage({
  companyName,
  tab,
  getTabPath = bizAdminTabPath,
  children,
}: BizAdminPageProps) {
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
      {/*
        탭을 고르면 주소가 바뀌어 링크다. 지금 탭은 aria-current="page"로 알린다. 모양은 Tab Chip과 같다. 헤더 메뉴(nav)와 겹치지 않게 landmark 대신 group이다.
        좁은 화면(320)에서 칩이 넘칠 때 마지막 칩이 화면 끝에서 잘려 보여 더 있다는 단서가 되도록, 줄이 화면 끝까지 닿게 하고(-mx-4) 안쪽 여백(px-4)을 둔다. 장보기 칩 줄과 같은 방식이다(ROC-274).
      */}
      <div
        role="group"
        aria-label="기업 관리자 메뉴"
        className="scrollbar-none flex gap-2 overflow-x-auto max-xl:-mx-4 max-xl:scroll-px-4 max-xl:px-4 xl:flex-wrap xl:overflow-visible"
      >
        {BIZ_ADMIN_TABS.map((item) => (
          <Link
            key={item.tab}
            to={getTabPath(item.tab)}
            aria-current={item.tab === tab ? 'page' : undefined}
            className={tabChipClassName({ selected: item.tab === tab })}
          >
            {item.label}
          </Link>
        ))}
      </div>
      {children}
    </main>
  );
}
