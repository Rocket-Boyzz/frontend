import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { AuthState } from './auth/types';
import { ROUTES } from './routes/paths';
import {
  FROM_TEST_ID,
  LOCATION_TEST_ID,
  renderWithRoute,
  TEST_AUTH_STATES,
} from './test/renderWithRoute';

const { anonymous, loading, consumerIncomplete, consumerComplete, company, operator } =
  TEST_AUTH_STATES;

function expectPathname(pathname: string) {
  expect(screen.getByTestId(LOCATION_TEST_ID)).toHaveTextContent(new RegExp(`^${pathname}$`));
}

function expectScreenHeading(screenName: string) {
  expect(screen.getByRole('heading', { level: 1, name: screenName })).toBeInTheDocument();
}

describe('비로그인 사용자의 보호 화면 접근', () => {
  it.each([
    ['/home', '/login'],
    ['/shop/products/1', '/login'],
    ['/biz/admin', '/biz/login'],
    ['/biz/create', '/biz/login'],
    ['/admin', '/admin/login'],
    ['/admin/requests/1', '/admin/login'],
  ])('%s → %s 로 보내고 원래 주소를 from에 남긴다', (path, loginPath) => {
    renderWithRoute(path, anonymous);

    expectPathname(loginPath);
    expect(screen.getByTestId(FROM_TEST_ID)).toHaveTextContent(path);
  });
});

describe('다른 역할 전용 화면 접근(SCR-034)', () => {
  it.each<{
    viewer: AuthState;
    path: string;
    title: string;
    description: string;
    navLabel: string;
    returnLabel: string;
    returnPath: string;
  }>([
    {
      viewer: consumerComplete,
      path: '/biz/admin',
      title: '권한이 없어요',
      description: '기업 회원 전용이라 소비자 계정으로는 이용할 수 없어요',
      navLabel: '소비자 메뉴',
      returnLabel: '홈으로 돌아가기',
      returnPath: '/home',
    },
    {
      viewer: company,
      path: '/shop',
      title: '권한이 없어요',
      description: '소비자 회원 전용이라 기업 계정으로는 이용할 수 없어요',
      navLabel: '기업 메뉴',
      returnLabel: '기업 관리자 페이지로',
      returnPath: '/biz/admin',
    },
    {
      viewer: consumerComplete,
      path: '/admin',
      title: '운영자 전용 화면이에요',
      description: '진열 요청 검토는 운영자 계정으로만 이용할 수 있어요',
      navLabel: '소비자 메뉴',
      returnLabel: '홈으로 돌아가기',
      returnPath: '/home',
    },
    {
      viewer: company,
      path: '/admin',
      title: '운영자 전용 화면이에요',
      description: '진열 요청 검토는 운영자 계정으로만 이용할 수 있어요',
      navLabel: '기업 메뉴',
      returnLabel: '기업 관리자 페이지로',
      returnPath: '/biz/admin',
    },
    {
      viewer: operator,
      path: '/biz/create',
      title: '권한이 없어요',
      description: '기업 회원 전용이라 운영자 계정으로는 이용할 수 없어요',
      navLabel: '운영자 메뉴',
      returnLabel: '운영자 페이지로',
      returnPath: '/admin',
    },
    {
      viewer: operator,
      path: '/home',
      title: '권한이 없어요',
      description: '소비자 회원 전용이라 운영자 계정으로는 이용할 수 없어요',
      navLabel: '운영자 메뉴',
      returnLabel: '운영자 페이지로',
      returnPath: '/admin',
    },
  ])(
    '$navLabel 사용자가 $path 에 오면 주소를 유지하고 안내한다',
    ({ viewer, path, title, description, navLabel, returnLabel, returnPath }) => {
      renderWithRoute(path, viewer);

      expectPathname(path);
      expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument();
      expect(screen.getByText(new RegExp(description))).toBeInTheDocument();
      expect(screen.getByText(`주소: ${path}`)).toBeInTheDocument();
      expect(screen.getByRole('navigation', { name: navLabel })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: returnLabel })).toHaveAttribute('href', returnPath);
    },
  );
});

describe('허용된 역할의 화면 표시', () => {
  it.each<[AuthState, string, string, string]>([
    [consumerComplete, '/home', ROUTES.consumerHome.screenName, '소비자 메뉴'],
    [consumerComplete, '/shop', ROUTES.shop.screenName, '소비자 메뉴'],
    [consumerComplete, '/shop/products/1', ROUTES.shopProduct.screenName, '소비자 메뉴'],
    [consumerComplete, '/my', ROUTES.myPage.screenName, '소비자 메뉴'],
    [company, '/biz/admin', ROUTES.bizAdmin.screenName, '기업 메뉴'],
    [company, '/biz/create', ROUTES.bizCreate.screenName, '기업 메뉴'],
    [company, '/biz/products/1/edit', ROUTES.bizProductEdit.screenName, '기업 메뉴'],
    [operator, '/admin', ROUTES.adminHome.screenName, '운영자 메뉴'],
    [operator, '/admin/requests/1', ROUTES.adminRequest.screenName, '운영자 메뉴'],
    [operator, '/shop', ROUTES.shop.screenName, '운영자 메뉴'],
    [operator, '/shop/products/1', ROUTES.shopProduct.screenName, '운영자 메뉴'],
  ])('%o 사용자는 %s 화면을 본다', (viewer, path, screenName, navLabel) => {
    renderWithRoute(path, viewer);

    expectPathname(path);
    expectScreenHeading(screenName);
    expect(screen.getByRole('navigation', { name: navLabel })).toBeInTheDocument();
  });
});

describe('소비자 프로필 완성 여부', () => {
  it.each(['/home', '/shop', '/my/profile'])(
    '프로필 미완성 소비자가 %s 에 오면 /join 으로 보낸다',
    (path) => {
      renderWithRoute(path, consumerIncomplete);

      expectPathname('/join');
      expectScreenHeading(ROUTES.join.screenName);
    },
  );

  it('프로필 미완성 소비자는 /join 을 본다', () => {
    renderWithRoute('/join', consumerIncomplete);

    expectPathname('/join');
    expectScreenHeading(ROUTES.join.screenName);
  });

  it('프로필 완성 소비자가 /join 에 오면 /home 으로 보낸다', () => {
    renderWithRoute('/join', consumerComplete);

    expectPathname('/home');
    expectScreenHeading(ROUTES.consumerHome.screenName);
  });

  it('프로필 완성 소비자는 /my/profile 을 본다', () => {
    renderWithRoute('/my/profile', consumerComplete);

    expectPathname('/my/profile');
    expectScreenHeading(ROUTES.myProfile.screenName);
  });

  it('비로그인 사용자가 /join 에 오면 /login 으로 보낸다', () => {
    renderWithRoute('/join', anonymous);

    expectPathname('/login');
  });

  it('기업 사용자가 /join 에 오면 주소를 유지하고 SCR-034를 보여 준다', () => {
    renderWithRoute('/join', company);

    expectPathname('/join');
    expect(screen.getByRole('heading', { level: 1, name: '권한이 없어요' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '기업 관리자 페이지로' })).toHaveAttribute(
      'href',
      '/biz/admin',
    );
  });
});

describe('로그인 사용자의 비회원 전용 화면 접근', () => {
  const guestOnlyPaths = ['/', '/login', '/biz/login', '/biz/signup', '/admin/login'];

  describe.each<[string, AuthState, string]>([
    ['소비자', consumerComplete, '/home'],
    ['기업', company, '/biz/admin'],
    ['운영자', operator, '/admin'],
  ])('%s', (_roleName, viewer, homePath) => {
    it.each(guestOnlyPaths)(`%s → ${homePath}`, (path) => {
      renderWithRoute(path, viewer);

      expectPathname(homePath);
    });
  });

  it('프로필 미완성 소비자는 /home 을 거쳐 /join 으로 간다', () => {
    renderWithRoute('/login', consumerIncomplete);

    expectPathname('/join');
  });

  it.each(guestOnlyPaths)('비로그인 사용자는 %s 를 본다', (path) => {
    renderWithRoute(path, anonymous);

    expectPathname(path);
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
  });
});

describe('없는 주소', () => {
  it.each(['/unknown', '/biz/unknown', '/worldcup'])('%s 는 404 화면을 보여 준다', (path) => {
    renderWithRoute(path, anonymous);

    expectPathname(path);
    expect(
      screen.getByRole('heading', { level: 1, name: '페이지를 찾을 수 없어요' }),
    ).toBeInTheDocument();
  });
});

describe('상품 생성 도우미 진입', () => {
  it('기업 상단 메뉴와 관리자 페이지 안의 링크가 모두 /biz/create 로 간다', () => {
    renderWithRoute('/biz/admin', company);

    const headerLink = within(screen.getByRole('navigation', { name: '기업 메뉴' })).getByRole(
      'link',
      { name: '상품 생성 도우미' },
    );
    const pageLink = within(screen.getByRole('main')).getByRole('link', {
      name: /상품 생성 도우미/,
    });

    expect(headerLink).toHaveAttribute('href', '/biz/create');
    expect(pageLink).toHaveAttribute('href', '/biz/create');
  });
});

describe('인증 상태 확인 중', () => {
  it.each(['/', '/login', '/join', '/home', '/shop', '/biz/admin', '/admin'])(
    '%s 에서 이동하지 않고 화면을 그리지 않는다',
    (path) => {
      renderWithRoute(path, loading);

      expectPathname(path);
      expect(screen.queryByRole('heading')).not.toBeInTheDocument();
      expect(screen.queryByRole('banner')).not.toBeInTheDocument();
    },
  );
});
