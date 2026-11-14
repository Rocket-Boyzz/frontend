/**
 * 주소의 근거.
 * - figma: Figma 화면에 주소가 명시됨
 * - poc: Figma 화면 구성 + PoC 경로를 근거로 정함
 * - proposed: 근거 문서 없이 새로 제안함. 팀 합의 전까지 바뀔 수 있다.
 */
export type RouteSource = 'figma' | 'poc' | 'proposed';

export interface ScreenRoute {
  path: string;
  screenId: string;
  /** 자리 화면에 표시할 작업용 이름. 화면 흐름도 문서의 공식 화면명이 정해지면 맞춘다. */
  screenName: string;
  source: RouteSource;
}

export const ROUTES = {
  landing: { path: '/', screenId: 'SCR-001', screenName: '랜딩', source: 'poc' },
  consumerLogin: {
    path: '/login',
    screenId: 'SCR-002·003',
    screenName: '소비자 로그인',
    source: 'poc',
  },
  consumerLoginCallback: {
    path: '/oauth/callback/:provider',
    screenId: 'SCR-002',
    screenName: '소셜 로그인 처리',
    source: 'proposed',
  },
  join: {
    path: '/join',
    screenId: 'SCR-004',
    screenName: '추가 정보 입력',
    source: 'poc',
  },
  /*
   * 법적 고지 두 화면은 어떤 가드도 거치지 않는 공개 주소다(ROC-254). 소셜 로그인 제공자 검수에 /privacy를 개인정보 처리방침 URL로 낸다.
   * 주소는 Jira ROC-254에서 정했고 Figma 프레임에는 주소가 없어 proposed로 둔다.
   */
  privacy: {
    path: '/privacy',
    screenId: 'SCR-035',
    screenName: '개인정보 처리방침',
    source: 'proposed',
  },
  terms: { path: '/terms', screenId: 'SCR-036', screenName: '이용약관', source: 'proposed' },
  /*
   * 기업 온보딩(SCR-037, ROC-333). 기업 서비스 진입 화면으로, 누구나 열 수 있는 공개 화면이라 어떤 가드도 거치지 않는다.
   * 로그인한 기업이 와도 온보딩을 그대로 보여 주고 헤더만 "관리자 페이지로"로 바꾼다. Figma 프레임에는 주소가 없어 proposed로 둔다.
   * 근거: 공통 ADR(제안) 기업 진입을 /biz 온보딩으로 분리, 로그인은 /biz/login 유지.
   */
  bizOnboarding: {
    path: '/biz',
    screenId: 'SCR-037',
    screenName: '기업 온보딩',
    source: 'proposed',
  },
  bizLogin: { path: '/biz/login', screenId: 'SCR-014', screenName: '기업 로그인', source: 'poc' },
  bizSignup: {
    path: '/biz/signup',
    screenId: 'SCR-015',
    screenName: '기업 회원가입',
    source: 'poc',
  },
  adminLogin: {
    path: '/admin/login',
    screenId: 'SCR-024',
    screenName: '운영자 로그인',
    source: 'poc',
  },
  consumerHome: { path: '/home', screenId: 'SCR-005', screenName: '홈', source: 'poc' },
  shop: { path: '/shop', screenId: 'SCR-006', screenName: '장보기', source: 'figma' },
  shopProduct: {
    path: '/shop/products/:productId',
    screenId: 'SCR-007',
    screenName: '상품 상세',
    source: 'proposed',
  },
  /*
   * 상품 월드컵 소비자 화면(FR-043, ROC-271). 화면 ID·주소를 정한 문서가 없어 주소는 제안값이고, 화면 ID는 미정이다.
   * 목록(/worldcup)에서 월드컵을 고르면 /worldcup/:worldCupId에서 대결부터 우승 결과까지 한 주소로 진행한다.
   * 근거: docs/adr/2026-11-10-worldcup-mock-first.md
   */
  worldCup: {
    path: '/worldcup',
    screenId: '상품 월드컵(ID 미정)',
    screenName: '상품 월드컵',
    source: 'proposed',
  },
  worldCupPlay: {
    path: '/worldcup/:worldCupId',
    screenId: '상품 월드컵(ID 미정)',
    screenName: '상품 월드컵 대결',
    source: 'proposed',
  },
  myPage: { path: '/my', screenId: 'SCR-011', screenName: '마이페이지', source: 'poc' },
  myProfile: {
    path: '/my/profile',
    screenId: 'SCR-004',
    screenName: '내 정보 수정',
    source: 'proposed',
  },
  bizAdmin: {
    path: '/biz/admin',
    screenId: 'SCR-016·023',
    screenName: '기업 관리자 페이지',
    source: 'figma',
  },
  bizCreate: {
    path: '/biz/create',
    screenId: 'SCR-017~021',
    screenName: '상품 생성 도우미',
    source: 'poc',
  },
  /*
   * 기업 상품 월드컵 만들기(FR-044, ROC-285). 화면 ID·주소를 정한 문서가 없어 주소는 제안값이고, 화면 ID는 미정이다.
   * Figma 상품 월드컵 만들기 (기업) 174:4933. 근거: docs/adr/2026-11-10-worldcup-mock-first.md
   */
  bizWorldCup: {
    path: '/biz/worldcup',
    screenId: '상품 월드컵 만들기(ID 미정)',
    screenName: '상품 월드컵',
    source: 'proposed',
  },
  bizProductEdit: {
    path: '/biz/products/:productDraftId/edit',
    screenId: 'SCR-022',
    screenName: '반려된 상품 수정 · 재요청',
    source: 'proposed',
  },
  adminHome: {
    path: '/admin',
    screenId: 'SCR-025',
    screenName: '서비스 운영자 페이지',
    source: 'figma',
  },
  adminRequest: {
    path: '/admin/requests/:requestId',
    screenId: 'SCR-026',
    screenName: '진열 요청 상세',
    source: 'proposed',
  },
} as const satisfies Record<string, ScreenRoute>;

export const ACCESS_DENIED_SCREEN_ID = 'SCR-034';
