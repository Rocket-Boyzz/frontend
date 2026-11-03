import { Link, useSearchParams } from 'react-router';
import { useAuth } from '../../auth/useAuth';
import { getSession } from '../../auth/session';
import { ROUTES } from '../../routes/paths';
import { DemandDashboardContainer } from '../dashboard/DemandDashboardContainer';
import { InsightsContainer } from '../insights/InsightsContainer';
import { BizAdminPage } from './BizAdminPage';
import { BIZ_ADMIN_TAB_PARAM as TAB_PARAM, BIZ_ADMIN_TABS, type BizAdminTab } from './bizAdminTabs';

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
 * 없거나 모르는 값이면 상품·진열 요청 탭이다. 상품·진열 요청(SCR-016)은 아직 자리만 둔다.
 */
export function BizAdminContainer() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = readTab(searchParams.get(TAB_PARAM));
  const companyName = useCompanyName();

  const changeTab = (next: BizAdminTab) => {
    setSearchParams(next === 'products' ? {} : { [TAB_PARAM]: next });
  };

  return (
    <BizAdminPage companyName={companyName} tab={tab} onTabChange={changeTab}>
      {tab === 'dashboard' && <DemandDashboardContainer />}
      {tab === 'products' && (
        <div className="flex flex-col gap-3">
          <p className="text-body-lg text-fg2">상품·진열 요청 목록은 준비 중이에요.</p>
          <Link to={ROUTES.bizCreate.path} className="text-fg2 underline hover:text-fg">
            상품 생성 도우미
          </Link>
        </div>
      )}
      {tab === 'insights' && <InsightsContainer />}
    </BizAdminPage>
  );
}
