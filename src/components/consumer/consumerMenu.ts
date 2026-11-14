/** 소비자 메뉴(데스크톱 헤더 nav·모바일 하단 탭)의 읽어 줄 이름. 한 화면 너비에서는 둘 중 하나만 보인다. */
export const CONSUMER_MENU_LABEL = '소비자 메뉴';

/** 상품 월드컵 메뉴 이름. 데스크톱 헤더(Nav Item)와 모바일 하단 탭(Tab Bar) 문구가 다르다. */
export const WORLD_CUP_LABEL = { desktop: '상품 월드컵', mobile: '월드컵' } as const;

/**
 * 소비자 화면 본문 너비. 1440 기준 좌우 144px(내용 너비 1152), 모바일은 좌우 16px(랜딩과 같은 방식).
 * box-content: 내용 너비를 최대 1152px로 두고 좌우 16px 여백을 그 바깥에 더한다.
 */
export const CONSUMER_CONTAINER_CLASS = 'mx-auto box-content max-w-288 px-4';

/**
 * 화면이 모바일 하단 고정 바를 자체로 그릴 때(상품 상세 행동 바, 모바일 102:1149) 화면 안 요소에 붙이는 속성.
 * ConsumerLayout이 이 속성을 가진 요소가 있으면 1280px 미만에서 하단 탭을 숨긴다(CSS :has). 공통 모바일 헤더는 그대로 보인다(ROC-340).
 * index.css의 scroll-padding-bottom도 이 속성으로 상세 행동 바 높이를 건다.
 */
export const OWN_MOBILE_BOTTOM_BAR_ATTRIBUTE = 'data-own-mobile-bottom-bar';

/**
 * 스크롤해도 화면 위에 고정되는 헤더 줄에 붙이는 속성(ROC-336). 카테고리 펼침 메뉴의 딤이 이 줄의 아래 끝에서 시작하도록 찾는 기준이다.
 */
export const STICKY_HEADER_ATTRIBUTE = 'data-consumer-sticky-header';
