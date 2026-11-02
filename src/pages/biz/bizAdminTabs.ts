import { ROUTES } from '../../routes/paths';

/** 기업 관리자 페이지(/biz/admin) 탭. 주소의 ?tab= 값과 같다(ROC-53). */
export type BizAdminTab = 'products' | 'dashboard' | 'insights';

export const BIZ_ADMIN_TABS: readonly { tab: BizAdminTab; label: string; screenId: string }[] = [
  { tab: 'products', label: '상품·진열 요청', screenId: 'SCR-016' },
  { tab: 'dashboard', label: '수요 검증 대시보드', screenId: 'SCR-023' },
  // AI 인사이트 탭의 화면 ID는 정해지지 않아 라우트의 화면 ID를 쓴다(ROC-61).
  { tab: 'insights', label: 'AI 인사이트', screenId: ROUTES.bizAdmin.screenId },
];
