import { ROUTES } from '../../routes/paths';

/** 기업 관리자 페이지(/biz/admin) 탭. 주소의 ?tab= 값과 같다(ROC-53). */
export type BizAdminTab = 'products' | 'dashboard' | 'insights';

/** 탭을 고르는 주소 검색어 이름 */
export const BIZ_ADMIN_TAB_PARAM = 'tab';

export const BIZ_ADMIN_TABS: readonly { tab: BizAdminTab; label: string; screenId: string }[] = [
  { tab: 'products', label: '상품·진열 요청', screenId: 'SCR-016' },
  { tab: 'dashboard', label: '수요 검증 대시보드', screenId: 'SCR-023' },
  // Figma가 AI 인사이트 탭을 SCR-023 프레임(119:2023 "SCR-023 AI 인사이트")으로 둔다(ROC-61).
  { tab: 'insights', label: 'AI 인사이트', screenId: 'SCR-023' },
];

/** 탭 주소. 상품·진열 요청은 기본 탭이라 검색어를 붙이지 않는다. */
export function bizAdminTabPath(tab: BizAdminTab): string {
  return tab === 'products'
    ? ROUTES.bizAdmin.path
    : `${ROUTES.bizAdmin.path}?${BIZ_ADMIN_TAB_PARAM}=${tab}`;
}
