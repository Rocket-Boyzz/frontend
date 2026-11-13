import { ROUTES } from '../routes/paths';

/** 기업 메뉴(데스크톱 헤더 nav·모바일 하단 탭)의 읽어 줄 이름. 한 화면 너비에서는 둘 중 하나만 보인다. */
export const BUSINESS_MENU_LABEL = '기업 메뉴';

/*
 * 메뉴는 관리자 페이지·상품 생성 도우미·상품 월드컵 셋이다. ROC-272에서는 월드컵을 확장 기능이라 뺐지만,
 * 기업 월드컵 만들기 화면(FR-044, ROC-285)이 생겨 Figma Header/Business 30:102·Tab Bar/Business 48:288대로 넣었다.
 * 하단 탭의 이름은 짧게 "관리자"·"월드컵"이다.
 */
export const BUSINESS_MENU_ITEMS = [
  { label: '관리자 페이지', tabLabel: '관리자', to: ROUTES.bizAdmin.path, tabIcon: 'chart' },
  {
    label: '상품 생성 도우미',
    tabLabel: '상품 생성 도우미',
    to: ROUTES.bizCreate.path,
    tabIcon: 'bulb',
  },
  { label: '상품 월드컵', tabLabel: '월드컵', to: ROUTES.bizWorldCup.path, tabIcon: 'trophyTab' },
] as const;
