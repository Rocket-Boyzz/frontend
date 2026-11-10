import { useSearchParams } from 'react-router';
import { useAuth } from '../../auth/useAuth';
import { getSession } from '../../auth/session';
import { DemandDashboardContainer } from '../dashboard/DemandDashboardContainer';
import { InsightsContainer } from '../insights/InsightsContainer';
import { BizAdminPage } from './BizAdminPage';
import { CompanyProductsContainer } from './CompanyProductsContainer';
import {
  BIZ_ADMIN_PERIOD_PARAM,
  BIZ_ADMIN_PRODUCT_PARAM,
  BIZ_ADMIN_TAB_PARAM as TAB_PARAM,
  BIZ_ADMIN_TABS,
  type BizAdminTab,
} from './bizAdminTabs';

function readTab(value: string | null): BizAdminTab {
  return BIZ_ADMIN_TABS.find((item) => item.tab === value)?.tab ?? 'products';
}

function useCompanyName(): string | undefined {
  const auth = useAuth();
  if (auth.status !== 'authenticated') return undefined;
  const session = getSession();
  return session?.role === 'company' ? session.company.name : undefined;
}

/**
 * 기업 관리자 페이지(/biz/admin). SCR-016·023이 같은 주소를 써서 탭을 ?tab=으로 고른다(ROC-53).
 * 없거나 모르는 값이면 상품·진열 요청 탭이다. 상품·진열 요청(SCR-016)은 목 데이터로 그린다(ROC-47, 연동 ROC-48).
 */
export function BizAdminContainer() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = readTab(searchParams.get(TAB_PARAM));
  const companyName = useCompanyName();

  // 대시보드와 AI 인사이트는 같은 상품·기간 선택을 쓰므로(ROC-64) 두 탭 사이에서는 선택을 가져간다. 상품·진열 요청 탭은 비운다.
  const changeTab = (next: BizAdminTab) => {
    const carriesSelection = next !== 'products' && tab !== 'products';
    const params = new URLSearchParams({ [TAB_PARAM]: next });
    if (carriesSelection) {
      for (const name of [BIZ_ADMIN_PRODUCT_PARAM, BIZ_ADMIN_PERIOD_PARAM]) {
        const value = searchParams.get(name);
        if (value) params.set(name, value);
      }
    }
    setSearchParams(next === 'products' ? {} : params);
  };

  return (
    <BizAdminPage companyName={companyName} tab={tab} onTabChange={changeTab}>
      {tab === 'dashboard' && <DemandDashboardContainer />}
      {tab === 'products' && <CompanyProductsContainer />}
      {tab === 'insights' && <InsightsContainer />}
    </BizAdminPage>
  );
}
