import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../api/client';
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

let server: ReturnType<typeof mockApi> | undefined;

function serve(logoutReply: MockApiReply = { status: 204 }) {
  server = mockApi((call) => (call.url === '/auth/logout' ? logoutReply : { status: 404 }));
  return server;
}

/*
 * 로그아웃 뒤 이동한 화면(랜딩 등)을 처음 그리는 데 걸리는 시간.
 * 전체 테스트를 병렬로 돌리면 랜딩 첫 렌더가 기본 대기 시간(1초)을 넘을 때가 있어 늘린다.
 */
const NAVIGATION_TIMEOUT_MS = 3000;

function expectPathname(pattern: RegExp) {
  expect(screen.getByTestId(LOCATION_TEST_ID)).toHaveTextContent(pattern);
}

function waitForPathname(pattern: RegExp) {
  return waitFor(() => expectPathname(pattern), { timeout: NAVIGATION_TIMEOUT_MS });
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
    const { calls } = serve();
    signIn(CONSUMER);
    renderWithRouteSource('/home', sessionAuthSource);

    fireEvent.click(screen.getByRole('button', { name: '로그아웃' }));

    await waitForPathname(/^\/$/);
    expect(calls.map((call) => `${call.method} ${call.url}`)).toEqual(['POST /auth/logout']);
    expect(sessionAuthSource.getSnapshot()).toEqual({ status: 'anonymous' });
    expect(screen.getByTestId(LOCATION_STATE_TEST_ID)).toHaveTextContent(/^null$/);
  });

  it('ROC-30: 기업 헤더에도 로그아웃 버튼이 있고, 누르면 랜딩에 간다', async () => {
    serve();
    signIn(COMPANY);
    renderWithRouteSource('/biz/admin', sessionAuthSource);

    fireEvent.click(screen.getByRole('button', { name: '로그아웃' }));

    await waitForPathname(/^\/$/);
    expect(sessionAuthSource.getSnapshot()).toEqual({ status: 'anonymous' });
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
    expect(sessionAuthSource.getSnapshot()).toEqual({ status: 'anonymous' });
  });

  it('ROC-30: 버튼을 여러 번 눌러도 로그아웃 요청은 한 번만 보낸다', async () => {
    const { calls } = serve();
    signIn(COMPANY);
    renderWithRouteSource('/biz/admin', sessionAuthSource);

    const button = screen.getByRole('button', { name: '로그아웃' });
    fireEvent.click(button);
    fireEvent.click(button);

    await waitForPathname(/^\/$/);
    expect(calls).toHaveLength(1);
  });

  it('ROC-30: 랜딩에 들어오면 로그아웃 이유를 지운다(이후 보호 화면은 ROC-27처럼 로그인으로 보낸다)', async () => {
    serve();
    signIn(COMPANY);
    renderWithRouteSource('/biz/admin', sessionAuthSource);
    fireEvent.click(screen.getByRole('button', { name: '로그아웃' }));
    await waitForPathname(/^\/$/);

    // 랜딩에 들어오면 로그아웃 이유를 지운다.
    await waitFor(() => expect(sessionAuthSource.getSnapshot()).toEqual({ status: 'anonymous' }));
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
