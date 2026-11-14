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
 * 화면이 모바일 상단·하단을 자체로 그릴 때(상품 상세 모바일 102:1149) 화면 안 요소에 붙이는 속성.
 * ConsumerLayout이 이 속성을 가진 요소가 있으면 1280px 미만에서 모바일 헤더·하단 탭을 숨긴다(CSS :has).
 */
export const OWN_MOBILE_CHROME_ATTRIBUTE = 'data-own-mobile-chrome';

/**
 * 스크롤해도 화면 위에 고정되는 헤더 줄에 붙이는 속성(ROC-336). 카테고리 펼침 메뉴의 딤이 이 줄의 아래 끝에서 시작하도록 찾는 기준이다.
 */
export const STICKY_HEADER_ATTRIBUTE = 'data-consumer-sticky-header';

/**
 * 스크롤해도 화면 위에 고정되는 바의 공통 클래스(ROC-336·ROC-340): 소비자 헤더 고정 줄과 상품 상세 모바일 상단 바가 같이 쓴다.
 * z-30: 본문 안 z-20 패널(장보기 소분류 등)이 고정 바 위로 올라오지 않게 한다. 아래 테두리는 바마다 디자인이 달라 여기에 넣지 않는다.
 * sticky는 가장 가까운 블록 부모 안에서만 붙으므로, 그 부모가 스크롤 끝까지 이어져야 한다(헤더는 ConsumerLayout, 상세 바는 상세 <main>).
 */
export const STICKY_BAR_BASE_CLASS = 'sticky top-0 z-30 shrink-0 bg-surface';
