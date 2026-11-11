import { ROUTES } from '../routes/paths';

/** 기업 메뉴(데스크톱 헤더 nav·모바일 하단 탭)의 읽어 줄 이름. 한 화면 너비에서는 둘 중 하나만 보인다. */
export const BUSINESS_MENU_LABEL = '기업 메뉴';

/*
 * 메뉴는 관리자 페이지·상품 생성 도우미 둘뿐이다. Figma Header/Business·Tab Bar/Business의 "상품 월드컵"(월드컵)은
 * 확장 기능이라 넣지 않는다(ROC-272 결정). 하단 탭의 이름은 짧게 "관리자"다(Tab Bar/Business 48:288).
 */
export const BUSINESS_MENU_ITEMS = [
  { label: '관리자 페이지', tabLabel: '관리자', to: ROUTES.bizAdmin.path, tabIcon: 'chart' },
  {
    label: '상품 생성 도우미',
    tabLabel: '상품 생성 도우미',
    to: ROUTES.bizCreate.path,
    tabIcon: 'bulb',
  },
] as const;
