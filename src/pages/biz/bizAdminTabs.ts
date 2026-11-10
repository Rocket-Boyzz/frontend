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

/** 대시보드·AI 인사이트 탭이 같이 쓰는 상품·기간 선택을 싣는 주소 검색어 이름(ROC-64) */
export const BIZ_ADMIN_PRODUCT_PARAM = 'product';
export const BIZ_ADMIN_PERIOD_PARAM = 'period';

/** 주소에 실은 상품·기간 선택. 값이 없으면 각 탭의 기본값(첫 상품·운영 기간 전체)이다. */
export interface BizAdminSelection {
  productId?: string;
  periodId?: string;
}

/** 주소 검색어에서 상품·기간 선택을 읽는다. 빈 값은 없는 것으로 본다. */
export function bizAdminSelectionOf(searchParams: URLSearchParams): BizAdminSelection {
  const productId = searchParams.get(BIZ_ADMIN_PRODUCT_PARAM);
  const periodId = searchParams.get(BIZ_ADMIN_PERIOD_PARAM);
  return {
    ...(productId && { productId }),
    ...(periodId && { periodId }),
  };
}

/**
 * 탭 주소. 상품·진열 요청은 기본 탭이라 검색어를 붙이지 않는다.
 * 대시보드·AI 인사이트 탭은 상품·기간 선택을 함께 실을 수 있다(ROC-64). 목록에 없는 값은 받는 쪽이 기본값으로 처리한다.
 */
export function bizAdminTabPath(tab: BizAdminTab, selection: BizAdminSelection = {}): string {
  if (tab === 'products') return ROUTES.bizAdmin.path;
  const params = new URLSearchParams({ [BIZ_ADMIN_TAB_PARAM]: tab });
  if (selection.productId) params.set(BIZ_ADMIN_PRODUCT_PARAM, selection.productId);
  if (selection.periodId) params.set(BIZ_ADMIN_PERIOD_PARAM, selection.periodId);
  return `${ROUTES.bizAdmin.path}?${params}`;
}
