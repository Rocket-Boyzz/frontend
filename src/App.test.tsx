import { act, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { AuthState } from './auth/types';
import { ROUTES } from './routes/paths';
import { serveCompanyProductsApi } from './test/companyProductsApi';
import { createMutableAuthSource } from './test/createMutableAuthSource';
import {
  FROM_TEST_ID,
  LOCATION_TEST_ID,
  renderWithRoute,
  renderWithRouteSource,
  TEST_AUTH_STATES,
} from './test/renderWithRoute';

const { anonymous, loading, consumerIncomplete, consumerComplete, company, operator } =
  TEST_AUTH_STATES;

// Figma 확정 문구(SCR-034)
const FIGMA_NO_PERMISSION = '권한이 없어요';
const FIGMA_BUSINESS_FOR_CONSUMER =
  '기업 관리자 페이지와 상품 생성 도우미는 기업 회원 전용이라 소비자 계정으로는 이용할 수 없어요.';
const FIGMA_SHOP_FOR_COMPANY =
  '장보기와 가상 구매는 소비자 회원 전용이라 기업 계정으로는 이용할 수 없어요. 우리 상품이 어떻게 보이는지는 최종 미리보기에서 확인할 수 있어요.';
const FIGMA_OPERATOR_ONLY_TITLE = '운영자 전용 화면이에요';
const FIGMA_OPERATOR_ONLY =
  '진열 요청 검토는 운영자 계정으로만 이용할 수 있어요. 운영자라면 로그아웃한 뒤 운영자 로그인으로 다시 들어와 주세요.';
// 사용자 지정 문구
const OPERATOR_NOT_ALLOWED = '현재 운영자 계정으로 이용할 수 없는 화면입니다.';
const MY_PAGE_FOR_COMPANY = '마이페이지는 소비자 계정에서 이용할 수 있습니다.';
const JOIN_FOR_COMPANY = '이 화면은 소비자 계정에서만 이용할 수 있습니다.';
const GENERIC_DENIED = '이 페이지에 접근할 권한이 없습니다.';
const NOT_FOUND_TITLE = '페이지를 찾을 수 없습니다.';
// 비회원 전용 화면의 h1(Figma 정식안 제목). 랜딩은 v4(ROC-332) 제목이다.
const GUEST_HEADINGS = {
  landing: '사는 맛은 진짜, 결제는 가짜.',
  consumerLogin: '가상 쇼핑 시작하기',
  bizLogin: '기업 로그인',
  bizSignup: '회사 정보를 입력해 주세요',
  adminLogin: '운영자 로그인',
} as const;
const ROLE_MENU_LABELS = ['소비자 메뉴', '기업 메뉴', '운영자 메뉴'];
// SCR-004 추가 정보 입력 v2의 h1(Figma 181:1845, 닉네임을 넘기지 않은 라우트 연결 상태)
const JOIN_HEADING = '연령대와 성별을 알려 주세요';

function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function expectPathname(pathname: string) {
  expect(screen.getByTestId(LOCATION_TEST_ID)).toHaveTextContent(
    new RegExp(`^${escapeRegExp(pathname)}$`),
  );
}

function expectFrom(pathname: string) {
  expect(screen.getByTestId(FROM_TEST_ID)).toHaveTextContent(
    new RegExp(`^${escapeRegExp(pathname)}$`),
  );
}

function expectScreenHeading(screenName: string) {
  expect(screen.getByRole('heading', { level: 1, name: screenName })).toBeInTheDocument();
}

function expectNoMenu() {
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
}

/**
 * 보는 사람 역할의 메뉴만 있는지 확인한다.
 * 소비자 레이아웃은 데스크톱 헤더 메뉴와 모바일 하단 탭에 같은 이름(소비자 메뉴)을 쓰고, 화면 너비별로 하나만 보인다.
 */
function expectOnlyMenu(navLabel: string) {
  const navigations = screen.getAllByRole('navigation');
  expect(navigations.length).toBeGreaterThan(0);
  for (const navigation of navigations) {
    expect(navigation).toHaveAccessibleName(navLabel);
  }
}

describe('비로그인 사용자의 보호 화면 접근', () => {
  it.each([
    ['/home', '/login'],
    ['/shop', '/login'],
    ['/shop/products/1', '/login'],
    ['/worldcup', '/login'],
    ['/worldcup/a2f4c7d0-3b1e-4f6a-9c85-7e0d1b2c3a01', '/login'],
    ['/my', '/login'],
    ['/my/profile', '/login'],
    ['/join', '/login'],
    ['/biz/admin', '/biz/login'],
    ['/biz/create', '/biz/login'],
    ['/biz/worldcup', '/biz/login'],
    ['/biz/products/1/edit', '/biz/login'],
    ['/admin', '/admin/login'],
    ['/admin/requests/1', '/admin/login'],
  ])('%s → %s 로 보내고 from에 원래 주소를 정확히 남긴다', (path, loginPath) => {
    renderWithRoute(path, anonymous);

    expectPathname(loginPath);
    expectFrom(path);
  });
});

interface DeniedCase {
  name: string;
  viewer: AuthState;
  path: string;
  title: string;
  /** Figma 본문이 없으면 null. */
  description: string | null;
  /** 메뉴 없는 레이아웃이면 null. */
  navLabel: string | null;
  returnLabel: string;
  returnPath: string;
}

describe('다른 역할 전용 화면 접근(SCR-034)', () => {
  it.each<DeniedCase>([
    {
      name: '소비자 → 기업 관리자 페이지',
      viewer: consumerComplete,
      path: '/biz/admin',
      title: FIGMA_NO_PERMISSION,
      description: FIGMA_BUSINESS_FOR_CONSUMER,
      navLabel: '소비자 메뉴',
      returnLabel: '홈으로 돌아가기',
      returnPath: '/home',
    },
    {
      name: '소비자 → 상품 생성 도우미',
      viewer: consumerComplete,
      path: '/biz/create',
      title: FIGMA_NO_PERMISSION,
      description: FIGMA_BUSINESS_FOR_CONSUMER,
      navLabel: '소비자 메뉴',
      returnLabel: '홈으로 돌아가기',
      returnPath: '/home',
    },
    {
      name: '소비자 → 기업 상품 월드컵(ROC-285)',
      viewer: consumerComplete,
      path: '/biz/worldcup',
      title: FIGMA_NO_PERMISSION,
      description: FIGMA_BUSINESS_FOR_CONSUMER,
      navLabel: '소비자 메뉴',
      returnLabel: '홈으로 돌아가기',
      returnPath: '/home',
    },
    {
      name: '기업 → 장보기',
      viewer: company,
      path: '/shop',
      title: FIGMA_NO_PERMISSION,
      description: FIGMA_SHOP_FOR_COMPANY,
      navLabel: '기업 메뉴',
      returnLabel: '기업 관리자 페이지로',
      returnPath: '/biz/admin',
    },
    {
      name: '기업 → 상품 상세',
      viewer: company,
      path: '/shop/products/1',
      title: FIGMA_NO_PERMISSION,
      description: FIGMA_SHOP_FOR_COMPANY,
      navLabel: '기업 메뉴',
      returnLabel: '기업 관리자 페이지로',
      returnPath: '/biz/admin',
    },
    {
      name: '기업 → 소비자 홈(공통 문구)',
      viewer: company,
      path: '/home',
      title: GENERIC_DENIED,
      description: null,
      navLabel: '기업 메뉴',
      returnLabel: '기업 관리자 페이지로',
      returnPath: '/biz/admin',
    },
    {
      name: '기업 → 상품 월드컵(ROC-271)',
      viewer: company,
      path: '/worldcup',
      title: GENERIC_DENIED,
      description: null,
      navLabel: '기업 메뉴',
      returnLabel: '기업 관리자 페이지로',
      returnPath: '/biz/admin',
    },
    {
      name: '기업 → 마이페이지',
      viewer: company,
      path: '/my',
      title: MY_PAGE_FOR_COMPANY,
      description: null,
      navLabel: '기업 메뉴',
      returnLabel: '기업 관리자 페이지로',
      returnPath: '/biz/admin',
    },
    {
      name: '기업 → 내 정보 수정',
      viewer: company,
      path: '/my/profile',
      title: MY_PAGE_FOR_COMPANY,
      description: null,
      navLabel: '기업 메뉴',
      returnLabel: '기업 관리자 페이지로',
      returnPath: '/biz/admin',
    },
    {
      name: '기업 → 추가 정보 입력',
      viewer: company,
      path: '/join',
      title: JOIN_FOR_COMPANY,
      description: null,
      navLabel: '기업 메뉴',
      returnLabel: '기업 관리자 페이지로',
      returnPath: '/biz/admin',
    },
    {
      name: '소비자 → 운영자 페이지',
      viewer: consumerComplete,
      path: '/admin',
      title: FIGMA_OPERATOR_ONLY_TITLE,
      description: FIGMA_OPERATOR_ONLY,
      navLabel: '소비자 메뉴',
      returnLabel: '홈으로 돌아가기',
      returnPath: '/home',
    },
    {
      name: '기업 → 진열 요청 상세',
      viewer: company,
      path: '/admin/requests/1',
      title: FIGMA_OPERATOR_ONLY_TITLE,
      description: FIGMA_OPERATOR_ONLY,
      navLabel: '기업 메뉴',
      returnLabel: '기업 관리자 페이지로',
      returnPath: '/biz/admin',
    },
    ...[
      '/biz/admin',
      '/biz/create',
      '/biz/worldcup',
      '/home',
      '/worldcup',
      '/my',
      '/my/profile',
      '/join',
    ].map((path): DeniedCase => ({
      name: `운영자 → ${path}`,
      viewer: operator,
      path,
      title: OPERATOR_NOT_ALLOWED,
      description: null,
      navLabel: '운영자 메뉴',
      returnLabel: '운영자 페이지로',
      returnPath: '/admin',
    })),
    {
      name: '프로필 미완성 소비자 → 기업 관리자 페이지',
      viewer: consumerIncomplete,
      path: '/biz/admin',
      title: FIGMA_NO_PERMISSION,
      description: FIGMA_BUSINESS_FOR_CONSUMER,
      navLabel: null,
      returnLabel: '추가 정보 입력으로 돌아가기',
      returnPath: '/join',
    },
    {
      name: '프로필 미완성 소비자 → 운영자 페이지',
      viewer: consumerIncomplete,
      path: '/admin',
      title: FIGMA_OPERATOR_ONLY_TITLE,
      description: FIGMA_OPERATOR_ONLY,
      navLabel: null,
      returnLabel: '추가 정보 입력으로 돌아가기',
      returnPath: '/join',
    },
  ])(
    '$name: 주소를 유지하고 안내한다',
    ({ viewer, path, title, description, navLabel, returnLabel, returnPath }) => {
      renderWithRoute(path, viewer);

      expectPathname(path);
      const main = screen.getByRole('main');
      expect(within(main).getByRole('heading', { level: 1, name: title })).toBeInTheDocument();
      if (description === null) {
        // 본문 없이 제목과 주소만 있다.
        expect(main.querySelectorAll('p')).toHaveLength(1);
      } else {
        expect(within(main).getByText(description)).toBeInTheDocument();
      }
      expect(within(main).getByText(`주소: ${path}`)).toBeInTheDocument();
      if (navLabel === null) {
        expectNoMenu();
      } else {
        expectOnlyMenu(navLabel);
      }
      expect(within(main).getByRole('link', { name: returnLabel })).toHaveAttribute(
        'href',
        returnPath,
      );
    },
  );
});

describe('허용된 역할의 화면 표시', () => {
  it.each<[string, AuthState, string, string, string]>([
    ['소비자', consumerComplete, '/home', ROUTES.consumerHome.screenName, '소비자 메뉴'],
    ['소비자', consumerComplete, '/shop', ROUTES.shop.screenName, '소비자 메뉴'],
    [
      '소비자',
      consumerComplete,
      '/shop/products/3f6b2c1e-8a4d-4f7e-9b21-5c0d7e8a1f42',
      ROUTES.shopProduct.screenName,
      '소비자 메뉴',
    ],
    ['소비자', consumerComplete, '/worldcup', ROUTES.worldCup.screenName, '소비자 메뉴'],
    ['소비자', consumerComplete, '/my', ROUTES.myPage.screenName, '소비자 메뉴'],
    ['소비자', consumerComplete, '/my/profile', ROUTES.myProfile.screenName, '소비자 메뉴'],
    ['기업', company, '/biz/admin', ROUTES.bizAdmin.screenName, '기업 메뉴'],
    ['기업', company, '/biz/create', ROUTES.bizCreate.screenName, '기업 메뉴'],
    ['기업', company, '/biz/worldcup', ROUTES.bizWorldCup.screenName, '기업 메뉴'],
    [
      '기업',
      company,
      '/biz/products/a1000000-0000-4000-8000-000000000002/edit',
      ROUTES.bizProductEdit.screenName,
      '기업 메뉴',
    ],
    ['운영자', operator, '/admin', ROUTES.adminHome.screenName, '운영자 메뉴'],
    // 목데이터(ROC-50)에 없는 요청이라 상세 대신 '찾을 수 없음' 안내가 운영자 레이아웃 안에 보인다.
    ['운영자', operator, '/admin/requests/1', '진열 요청을 찾을 수 없어요', '운영자 메뉴'],
    ['운영자', operator, '/shop', ROUTES.shop.screenName, '운영자 메뉴'],
    [
      '운영자',
      operator,
      '/shop/products/3f6b2c1e-8a4d-4f7e-9b21-5c0d7e8a1f42',
      ROUTES.shopProduct.screenName,
      '운영자 메뉴',
    ],
  ])(
    '%s 사용자는 %s 화면을 자기 레이아웃 안에서 본다',
    (_roleName, viewer, path, screenName, navLabel) => {
      renderWithRoute(path, viewer);

      expectPathname(path);
      expectScreenHeading(screenName);
      expectOnlyMenu(navLabel);
    },
  );
});

describe('소비자 프로필 완성 여부', () => {
  it.each(['/home', '/shop', '/shop/products/1', '/worldcup', '/my', '/my/profile'])(
    '프로필 미완성 소비자가 %s 에 오면 /join 으로 보낸다',
    (path) => {
      renderWithRoute(path, consumerIncomplete);

      expectPathname('/join');
      expectScreenHeading(JOIN_HEADING);
    },
  );

  it('프로필 미완성 소비자는 /join 에서 SCR-004 추가 정보 입력을 공통 헤더·메뉴 없이 본다(ROC-28)', () => {
    const { container } = renderWithRoute('/join', consumerIncomplete);

    expectPathname('/join');
    expect(container.querySelector('[data-screen-id="SCR-004"]')).toBeInTheDocument();
    expectScreenHeading(JOIN_HEADING);
    expectNoMenu();
    expect(screen.queryByRole('banner')).not.toBeInTheDocument();
  });

  it('프로필 완성 소비자가 /join 에 오면 /home 으로 보낸다', () => {
    renderWithRoute('/join', consumerComplete);

    expectPathname('/home');
    expectScreenHeading(ROUTES.consumerHome.screenName);
  });
});

describe('비회원 전용 화면', () => {
  const guestScreens = [
    ROUTES.landing,
    ROUTES.consumerLogin,
    ROUTES.bizLogin,
    ROUTES.bizSignup,
    ROUTES.adminLogin,
  ];

  // 각 화면의 h1은 Figma 정식안 제목이다(자리 화면의 screenName이 아니다).
  it.each<[string, string, string]>([
    [ROUTES.landing.path, 'SCR-001', GUEST_HEADINGS.landing],
    [ROUTES.consumerLogin.path, 'SCR-002', GUEST_HEADINGS.consumerLogin],
    [ROUTES.bizLogin.path, 'SCR-014', GUEST_HEADINGS.bizLogin],
    [ROUTES.bizSignup.path, 'SCR-015', GUEST_HEADINGS.bizSignup],
    [ROUTES.adminLogin.path, 'SCR-024', GUEST_HEADINGS.adminLogin],
  ])('비로그인 사용자는 %s 에서 %s 화면을 역할 메뉴 없이 본다', (path, screenId, heading) => {
    const { container } = renderWithRoute(path, anonymous);

    expectPathname(path);
    expect(container.querySelector(`[data-screen-id="${screenId}"]`)).toBeInTheDocument();
    expectScreenHeading(heading);
    // 랜딩은 자체 상단 메뉴(처음 화면 메뉴)가 있다. 로그인 후 역할 메뉴는 보이지 않아야 한다.
    for (const roleMenu of ROLE_MENU_LABELS) {
      expect(screen.queryByRole('navigation', { name: roleMenu })).not.toBeInTheDocument();
    }
  });

  describe.each<[string, AuthState, string]>([
    ['소비자', consumerComplete, '/home'],
    ['기업', company, '/biz/admin'],
    ['운영자', operator, '/admin'],
  ])('로그인한 %s', (_roleName, viewer, homePath) => {
    it.each(guestScreens.map((screenRoute) => screenRoute.path))(`%s → ${homePath}`, (path) => {
      renderWithRoute(path, viewer);

      expectPathname(homePath);
    });
  });

  it('프로필 미완성 소비자는 /home 을 거쳐 /join 으로 간다', () => {
    renderWithRoute('/login', consumerIncomplete);

    expectPathname('/join');
  });
});

describe('기업 온보딩(SCR-037, 공개 화면)', () => {
  const ONBOARDING_HEADING = '출시는 감이 아니라, 반응으로 정합니다.';

  // ROC-333: /biz는 어떤 가드도 거치지 않아 누구나 같은 온보딩을 본다. 로그인한 기업도 /biz/admin 으로 보내지 않는다.
  it.each<[string, AuthState]>([
    ['비로그인', anonymous],
    ['복원 중', loading],
    ['소비자', consumerComplete],
    ['가입 정보 미완성 소비자', consumerIncomplete],
    ['운영자', operator],
    ['기업', company],
  ])('ROC-333: %s 사용자는 /biz 에서 기업 온보딩을 그대로 본다', (_label, viewer) => {
    const { container } = renderWithRoute(ROUTES.bizOnboarding.path, viewer);

    expectPathname('/biz');
    expect(container.querySelector('[data-screen-id="SCR-037"]')).toBeInTheDocument();
    expectScreenHeading(ONBOARDING_HEADING);
  });

  it.each<[string, AuthState]>([
    ['비로그인', anonymous],
    ['소비자', consumerComplete],
    ['운영자', operator],
  ])(
    'ROC-333: %s 사용자의 /biz 헤더에는 로그인·시작하기가 있고 관리자 페이지 버튼은 없다',
    (_label, viewer) => {
      renderWithRoute(ROUTES.bizOnboarding.path, viewer);

      const header = screen.getByRole('banner');
      expect(within(header).getByRole('link', { name: '로그인' })).toHaveAttribute(
        'href',
        '/biz/login',
      );
      expect(within(header).getByRole('link', { name: '시작하기' })).toHaveAttribute(
        'href',
        '/biz/login',
      );
      expect(
        within(header).queryByRole('link', { name: '관리자 페이지로' }),
      ).not.toBeInTheDocument();
    },
  );

  it('ROC-333: 세션 복원 중에도 /biz 온보딩은 그리되 헤더 오른쪽은 비우고, 끝나면 비로그인·기업에 맞는 링크로 바뀐다', () => {
    const { source, setState } = createMutableAuthSource(loading);
    renderWithRouteSource(ROUTES.bizOnboarding.path, source);

    expectPathname('/biz');
    expectScreenHeading(ONBOARDING_HEADING);
    const header = screen.getByRole('banner');
    for (const name of ['로그인', '시작하기', '관리자 페이지로']) {
      expect(within(header).queryByRole('link', { name })).not.toBeInTheDocument();
    }

    act(() => setState(company));

    expectPathname('/biz');
    expect(
      within(screen.getByRole('banner')).getByRole('link', { name: '관리자 페이지로' }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('banner')).queryByRole('link', { name: '로그인' }),
    ).not.toBeInTheDocument();
  });

  it('ROC-333: 로그인한 기업의 /biz 헤더는 로그인·시작하기 대신 "관리자 페이지로"(/biz/admin) 하나만 보인다', () => {
    renderWithRoute(ROUTES.bizOnboarding.path, company);

    const header = screen.getByRole('banner');
    expect(within(header).getByRole('link', { name: '관리자 페이지로' })).toHaveAttribute(
      'href',
      '/biz/admin',
    );
    expect(within(header).queryByRole('link', { name: '로그인' })).not.toBeInTheDocument();
    expect(within(header).queryByRole('link', { name: '시작하기' })).not.toBeInTheDocument();
  });
});

describe('없는 주소(404)', () => {
  it.each(['/unknown', '/biz/unknown', '/shop/unknown'])(
    '비로그인 사용자가 %s 에 오면 메뉴 없이 404를 보여 주고 랜딩으로 돌아가는 링크를 둔다',
    (path) => {
      renderWithRoute(path, anonymous);

      expectPathname(path);
      expectScreenHeading(NOT_FOUND_TITLE);
      expectNoMenu();
      expect(
        within(screen.getByRole('main')).getByRole('link', { name: '처음 화면으로 돌아가기' }),
      ).toHaveAttribute('href', '/');
    },
  );

  it.each<[string, AuthState, string, string]>([
    ['소비자', consumerComplete, '홈으로 돌아가기', '/home'],
    ['기업', company, '기업 관리자 페이지로', '/biz/admin'],
    ['운영자', operator, '운영자 페이지로', '/admin'],
  ])('로그인한 %s 는 역할 기본 화면으로 돌아가는 링크를 본다', (_roleName, viewer, label, href) => {
    renderWithRoute('/shop/unknown', viewer);

    expectPathname('/shop/unknown');
    expectScreenHeading(NOT_FOUND_TITLE);
    expectNoMenu();
    expect(within(screen.getByRole('main')).getByRole('link', { name: label })).toHaveAttribute(
      'href',
      href,
    );
  });
});

describe('상품 생성 도우미 진입', () => {
  let server: ReturnType<typeof serveCompanyProductsApi> | undefined;

  afterEach(() => {
    server?.restore();
    server = undefined;
  });

  it('기업 상단 메뉴와 관리자 페이지 안의 링크가 모두 /biz/create 로 간다', async () => {
    server = serveCompanyProductsApi();
    renderWithRoute('/biz/admin', company);

    // 기업 메뉴는 헤더 nav와 모바일 하단 탭(ROC-272) 두 곳에 있으므로 헤더 안에서 찾는다.
    const headerLink = within(
      within(screen.getByRole('banner')).getByRole('navigation', { name: '기업 메뉴' }),
    ).getByRole('link', { name: '상품 생성 도우미' });
    // 목록(가짜 백엔드)의 요청 전 상품 "이어서 작성"이 상품 생성 도우미로 간다(ROC-47). 표(데스크톱)와 카드(모바일)에 하나씩 있다.
    const pageLinks = await within(screen.getByRole('main')).findAllByRole('link', {
      name: '흑임자 두유 라떼 이어서 작성',
    });

    expect(headerLink).toHaveAttribute('href', '/biz/create');
    for (const pageLink of pageLinks) expect(pageLink).toHaveAttribute('href', '/biz/create');
  });
});

describe('인증 상태 확인 중', () => {
  it.each(['/', '/login', '/join', '/home', '/shop', '/biz/admin', '/admin', '/unknown'])(
    '%s 에서 이동하지 않고 보호 화면을 그리지 않는다',
    (path) => {
      renderWithRoute(path, loading);

      expectPathname(path);
      if (path === '/unknown') {
        // 404는 인증과 무관하게 보여 준다.
        expectScreenHeading(NOT_FOUND_TITLE);
        return;
      }
      expect(screen.queryByRole('heading')).not.toBeInTheDocument();
      expect(screen.queryByRole('banner')).not.toBeInTheDocument();
    },
  );

  it('확인이 끝나 비로그인이 되면 그때 로그인으로 보낸다', () => {
    const { source, setState } = createMutableAuthSource(loading);
    renderWithRouteSource('/home', source);

    expectPathname('/home');
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();

    act(() => setState(anonymous));

    expectPathname('/login');
    expectFrom('/home');
    expectScreenHeading(GUEST_HEADINGS.consumerLogin);
  });

  it('확인이 끝나 기업으로 로그인되면 그 자리에서 화면을 그린다', () => {
    const { source, setState } = createMutableAuthSource(loading);
    renderWithRouteSource('/biz/admin', source);

    expect(screen.queryByRole('heading')).not.toBeInTheDocument();

    act(() => setState(company));

    expectPathname('/biz/admin');
    expectScreenHeading(ROUTES.bizAdmin.screenName);
  });
});
