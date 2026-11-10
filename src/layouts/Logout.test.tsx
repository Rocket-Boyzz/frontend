import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../api/client';
import { LANDING_LOGGED_OUT_MESSAGE } from '../pages/landing/LandingPage';
import { type AuthSession, clearSession, sessionAuthSource, signIn } from '../auth/session';
import { errorBody, mockApi, type MockApiReply } from '../test/mockApi';
import {
  LOCATION_STATE_TEST_ID,
  LOCATION_TEST_ID,
  renderWithRouteSource,
} from '../test/renderWithRoute';

const CONSUMER: AuthSession = {
  role: 'consumer',
  accessToken: 'consumer-access',
  profileComplete: true,
  consumer: { id: 'u-1', nickname: '장보는곰', ageGroup: '30대', gender: 'FEMALE' },
};
const COMPANY: AuthSession = {
  role: 'company',
  accessToken: 'company-access',
  company: { id: 'c-1', name: '가온식품', maskedBizRegNo: '123-45-*****' },
};
const OPERATOR: AuthSession = {
  role: 'operator',
  accessToken: 'operator-access',
  operator: { id: 'o-1', loginId: 'admin' },
};

const PRODUCTS_REPLY = {
  items: [{ id: 'p-1', name: '상품', price: 1000, unitLabel: '100g', imageUrl: '', categoryId: 2 }],
  nextCursor: null,
};

let server: ReturnType<typeof mockApi> | undefined;

function serve(logoutReply: MockApiReply = { status: 204 }) {
  server = mockApi((call) => (call.url === '/auth/logout' ? logoutReply : { status: 404 }));
  return server;
}

function expectPathname(pattern: RegExp) {
  expect(screen.getByTestId(LOCATION_TEST_ID)).toHaveTextContent(pattern);
}

function waitForPathname(pattern: RegExp) {
  return waitFor(() => expectPathname(pattern));
}

/**
 * 로그아웃 이유(signOut)는 주소가 바뀐 뒤 GuestOnlyGuard의 effect가 지운다.
 * 주소 확인이 끝난 시점에는 아직 남아 있을 수 있으므로 기다려서 확인한다.
 */
function waitForAnonymous() {
  return waitFor(() => expect(sessionAuthSource.getSnapshot()).toEqual({ status: 'anonymous' }));
}

beforeEach(() => {
  clearSession();
});

afterEach(() => {
  server?.restore();
  server = undefined;
  clearSession();
  vi.restoreAllMocks();
});

describe('헤더 로그아웃 (ROC-30)', () => {
  it('ROC-30: 소비자 헤더에 세션의 닉네임을 보여 준다', () => {
    signIn(CONSUMER);

    renderWithRouteSource('/home', sessionAuthSource);

    expect(screen.getByText('장보는곰 님')).toBeInTheDocument();
  });

  it('ROC-30: 소비자가 로그아웃하면 POST /auth/logout 을 부르고 비로그인으로 랜딩에 간다', async () => {
    // 홈이 부르는 GET /products는 상품 1개로 응답해, 후보를 더 바꾸지 않고 두 섹션 요청만 나가게 한다.
    server = mockApi((call) => {
      if (call.url === '/auth/logout') return { status: 204 };
      if (call.url.startsWith('/products')) return { status: 200, data: PRODUCTS_REPLY };
      return { status: 404 };
    });
    const { calls } = server;
    signIn(CONSUMER);
    renderWithRouteSource('/home', sessionAuthSource);
    // 홈이 섹션 상품(GET /products 두 번, ROC-192)을 부르는 것을 기다린 뒤, 로그아웃 클릭 이후의 요청만 확인한다.
    await waitFor(() =>
      expect(
        calls.filter((call) => call.url.startsWith('/products')).length,
      ).toBeGreaterThanOrEqual(2),
    );
    const before = calls.length;

    fireEvent.click(screen.getByRole('button', { name: '로그아웃' }));

    await waitForPathname(/^\/$/);
    expect(calls.slice(before).map((call) => `${call.method} ${call.url}`)).toEqual([
      'POST /auth/logout',
    ]);
    await waitForAnonymous();
  });

  it.each([
    ['소비자', CONSUMER, '/home'],
    ['기업', COMPANY, '/biz/admin'],
  ])(
    'ROC-30: %s 계정이 로그아웃하면 랜딩에서 "로그아웃했어요" Toast를 한 번 보고, history 상태는 지운다',
    async (_, session, path) => {
      serve();
      signIn(session);
      renderWithRouteSource(path, sessionAuthSource, { isStrictMode: true });

      fireEvent.click(screen.getByRole('button', { name: '로그아웃' }));

      await waitForPathname(/^\/$/);
      expect(screen.getByText(LANDING_LOGGED_OUT_MESSAGE)).toBeInTheDocument();
      // 새로고침·뒤로 가기로 다시 보이지 않도록 history 상태는 지운다.
      await waitFor(() =>
        expect(screen.getByTestId(LOCATION_STATE_TEST_ID)).toHaveTextContent(/^null$/),
      );
      expect(screen.getByText(LANDING_LOGGED_OUT_MESSAGE)).toBeInTheDocument();
    },
  );

  it('ROC-30: 로그아웃하지 않고 랜딩에 들어오면(새로고침·재진입) Toast가 없다', async () => {
    renderWithRouteSource('/', sessionAuthSource);

    await waitForAnonymous();
    expect(screen.queryByText(LANDING_LOGGED_OUT_MESSAGE)).not.toBeInTheDocument();
  });

  it('ROC-30: 기업 헤더에도 로그아웃 버튼이 있고, 누르면 랜딩에 간다', async () => {
    serve();
    signIn(COMPANY);
    renderWithRouteSource('/biz/admin', sessionAuthSource);

    fireEvent.click(screen.getByRole('button', { name: '로그아웃' }));

    await waitForPathname(/^\/$/);
    await waitForAnonymous();
  });

  it('ROC-30: 운영자가 로그아웃하면 운영자 로그인으로 가서 "로그아웃했어요" Toast를 한 번 본다', async () => {
    serve();
    signIn(OPERATOR);
    renderWithRouteSource('/admin', sessionAuthSource, { isStrictMode: true });

    fireEvent.click(screen.getByRole('button', { name: '로그아웃' }));

    await waitForPathname(/^\/admin\/login$/);
    expect(screen.getByText('로그아웃했어요')).toBeInTheDocument();
    // 새로고침·뒤로 가기로 다시 보이지 않도록 history 상태는 지운다.
    await waitFor(() =>
      expect(screen.getByTestId(LOCATION_STATE_TEST_ID)).toHaveTextContent(/^null$/),
    );
    expect(screen.getByText('로그아웃했어요')).toBeInTheDocument();
  });

  it('ROC-30: 운영자가 장보기를 보다가 로그아웃해도 운영자 로그인으로 간다', async () => {
    serve();
    signIn(OPERATOR);
    renderWithRouteSource('/shop', sessionAuthSource);

    fireEvent.click(screen.getByRole('button', { name: '로그아웃' }));

    await waitForPathname(/^\/admin\/login$/);
  });

  it('ROC-30: 로그아웃 요청이 실패해도 이 브라우저에서는 로그아웃한다', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    serve('network-error');
    signIn(COMPANY);
    renderWithRouteSource('/biz/admin', sessionAuthSource);

    fireEvent.click(screen.getByRole('button', { name: '로그아웃' }));

    await waitForPathname(/^\/$/);
    await waitForAnonymous();
  });

  it('ROC-30: 버튼을 여러 번 눌러도 로그아웃 요청은 한 번만 보낸다', async () => {
    const { calls } = serve();
    signIn(COMPANY);
    renderWithRouteSource('/biz/admin', sessionAuthSource);

    const button = screen.getByRole('button', { name: '로그아웃' });
    fireEvent.click(button);
    fireEvent.click(button);

    await waitForPathname(/^\/$/);
    // 기업 관리자 페이지가 목록을 부르므로(ROC-48) 로그아웃 요청만 센다.
    expect(calls.filter((call) => call.url === '/auth/logout')).toHaveLength(1);
  });

  it('ROC-30: 랜딩에 들어오면 로그아웃 이유를 지운다(이후 보호 화면은 ROC-27처럼 로그인으로 보낸다)', async () => {
    serve();
    signIn(COMPANY);
    renderWithRouteSource('/biz/admin', sessionAuthSource);
    fireEvent.click(screen.getByRole('button', { name: '로그아웃' }));
    await waitForPathname(/^\/$/);

    // 랜딩에 들어오면 로그아웃 이유를 지운다.
    await waitForAnonymous();
    expect(sessionAuthSource.getSnapshot()).not.toHaveProperty('signOut');
  });
});

describe('토큰 만료로 로그아웃 (ROC-30)', () => {
  it('ROC-30: 보던 화면에서 갱신이 403 ACCOUNT_SUSPENDED면 기업 로그인으로 가서 서버 문구를 본다', async () => {
    server = mockApi((call) =>
      call.url === '/auth/refresh'
        ? { status: 403, data: errorBody('ACCOUNT_SUSPENDED', '이용이 정지된 기업 계정이에요.') }
        : { status: 401, data: errorBody('UNAUTHORIZED', '로그인이 필요해요.') },
    );
    signIn(COMPANY);
    renderWithRouteSource('/biz/create', sessionAuthSource);

    await act(async () => {
      await apiClient.get('/companies/me/products').catch(() => undefined);
    });

    await waitForPathname(/^\/biz\/login$/);
    expect(screen.getByText('이용이 정지된 기업 계정이에요.')).toBeInTheDocument();
    // 문구는 history에서 지우고, 다시 로그인하면 원래 화면으로 돌아가도록 from은 남긴다.
    await waitFor(() =>
      expect(screen.getByTestId(LOCATION_STATE_TEST_ID)).not.toHaveTextContent('정지'),
    );
    expect(screen.getByTestId(LOCATION_STATE_TEST_ID)).toHaveTextContent('/biz/create');
  });

  it('ROC-30: 로그인을 다시 시도하면 만료 문구 대신 그 결과를 보여 준다', async () => {
    server = mockApi(() => ({
      status: 401,
      data: errorBody('INVALID_CREDENTIALS', '아이디 또는 비밀번호가 맞지 않아요.'),
    }));
    clearSession({ role: 'company', reason: 'expired', message: '이용이 정지된 기업 계정이에요.' });
    renderWithRouteSource('/biz/admin', sessionAuthSource);
    await waitForPathname(/^\/biz\/login$/);

    fireEvent.change(screen.getByLabelText('아이디'), { target: { value: 'gaon' } });
    fireEvent.change(screen.getByLabelText('비밀번호'), { target: { value: 'wrong' } });
    fireEvent.click(screen.getByRole('button', { name: '로그인' }));

    expect(await screen.findByText('아이디 또는 비밀번호가 맞지 않아요.')).toBeInTheDocument();
    expect(screen.queryByText('이용이 정지된 기업 계정이에요.')).not.toBeInTheDocument();
  });
});
