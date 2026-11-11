import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RETRY_LATER_MESSAGE } from '../../api/apiError';
import { LOGIN_PROVIDER_STORAGE_KEY } from '../../auth/loginMethod';
import { clearSession, sessionAuthSource } from '../../auth/session';
import { readSignupToken } from '../../auth/signupToken';
import { OAUTH_PENDING_STORAGE_KEY, prepareOAuthLogin } from '../../auth/socialLogin';
import { navigateToExternalUrl } from '../../routes/externalNavigation';
import { errorBody, mockApi, type MockApiReply } from '../../test/mockApi';
import {
  LOCATION_STATE_TEST_ID,
  LOCATION_TEST_ID,
  renderWithRouteSource,
} from '../../test/renderWithRoute';
import { SOCIAL_LOGIN_MESSAGES } from './socialLoginMessages';

vi.mock('../../routes/externalNavigation', () => ({ navigateToExternalUrl: vi.fn() }));

const CONSUMER = { id: 'u-1', nickname: '장보기', ageGroup: '30대', gender: '여' };
const EXISTING_MEMBER = {
  accessToken: 'access-u',
  tokenType: 'Bearer',
  consumer: CONSUMER,
  isNew: false,
  profileComplete: true,
};
const ORIGIN = window.location.origin;

let server: ReturnType<typeof mockApi> | undefined;

function replyWith(reply: MockApiReply) {
  server = mockApi(() => reply);
}

function expectPathname(pathname: string) {
  expect(screen.getByTestId(LOCATION_TEST_ID)).toHaveTextContent(new RegExp(`^${pathname}$`));
}

/** 소셜 로그인을 시작한 것처럼 state를 저장하고, 제공자가 돌려보낼 콜백 주소를 만든다. */
function startedCallbackPath(
  provider: 'kakao' | 'naver' | 'google',
  { returnTo = null, code = 'code-1' }: { returnTo?: string | null; code?: string } = {},
) {
  const result = prepareOAuthLogin(provider, returnTo);
  if (!result.ok) throw new Error('client id가 없습니다.');
  const state = new URL(result.authorizeUrl).searchParams.get('state') ?? '';
  return { path: `/oauth/callback/${provider}?code=${code}&state=${state}`, state };
}

beforeEach(() => {
  // 세션은 앱 시작 때 복원 중(loading)으로 시작하므로(ROC-30), 비로그인에서 시작한다.
  clearSession();
  vi.stubEnv('VITE_OAUTH_KAKAO_CLIENT_ID', 'kakao-client');
  vi.stubEnv('VITE_OAUTH_NAVER_CLIENT_ID', 'naver-client');
  vi.stubEnv('VITE_OAUTH_GOOGLE_CLIENT_ID', '');
});

afterEach(() => {
  server?.restore();
  server = undefined;
  clearSession();
  sessionStorage.clear();
  localStorage.removeItem(LOGIN_PROVIDER_STORAGE_KEY);
  vi.unstubAllEnvs();
  vi.mocked(navigateToExternalUrl).mockClear();
});

describe('소비자 로그인(SCR-002) 소셜 로그인 시작 (ROC-27)', () => {
  it('ROC-27: 제공자를 고르면 state를 저장하고 제공자 인가 주소로 이동한다', () => {
    renderWithRouteSource('/login', sessionAuthSource);

    fireEvent.click(screen.getByRole('button', { name: '카카오로 계속하기' }));

    expect(navigateToExternalUrl).toHaveBeenCalledTimes(1);
    const url = new URL(vi.mocked(navigateToExternalUrl).mock.calls[0][0]);
    expect(`${url.origin}${url.pathname}`).toBe('https://kauth.kakao.com/oauth/authorize');
    expect(sessionStorage.getItem(OAUTH_PENDING_STORAGE_KEY)).toContain(
      url.searchParams.get('state'),
    );
    // 이동하는 동안 다시 누르지 못하게 막는다.
    expect(screen.getByRole('button', { name: '카카오로 계속하기' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('ROC-27: client id가 없는 제공자는 이동하지 않고 준비 중 문구를 보인다', () => {
    renderWithRouteSource('/login', sessionAuthSource);

    fireEvent.click(screen.getByRole('button', { name: 'Google로 계속하기' }));

    expect(navigateToExternalUrl).not.toHaveBeenCalled();
    expect(screen.getByText(SOCIAL_LOGIN_MESSAGES.notConfigured('google'))).toBeInTheDocument();
  });
});

describe('소셜 로그인 콜백 (ROC-27)', () => {
  it('ROC-27: 기존 회원이면 백엔드에 code·redirectUri·state를 보내고 로그인 후 /home으로 간다', async () => {
    replyWith({ status: 200, data: EXISTING_MEMBER });
    const { path, state } = startedCallbackPath('naver');

    renderWithRouteSource(path, sessionAuthSource);

    await waitFor(() => expectPathname('/home'));
    // 로그인 뒤 도착한 홈의 소비자 헤더가 분류 목록(GET /categories)을 부르므로(ROC-36) 로그인 콜백 요청만 본다.
    const callbackCalls = server?.calls.filter((call) => call.url !== '/categories');
    expect(callbackCalls).toHaveLength(1);
    expect(callbackCalls?.[0]).toMatchObject({
      method: 'POST',
      url: '/consumers/oauth/naver',
      body: { code: 'code-1', redirectUri: `${ORIGIN}/oauth/callback/naver`, state },
    });
    expect(sessionAuthSource.getSnapshot()).toEqual({
      status: 'authenticated',
      role: 'consumer',
      profileComplete: true,
    });
  });

  it('ROC-27: StrictMode에서 effect가 두 번 실행돼도 state를 한 번만 확인하고 백엔드를 한 번만 부른다', async () => {
    replyWith({ status: 200, data: EXISTING_MEMBER });
    const { path } = startedCallbackPath('kakao');

    renderWithRouteSource(path, sessionAuthSource, { isStrictMode: true });

    // 두 번째 실행이 이미 지운 state를 다시 확인하면 /login(state 불일치)으로 튕긴다. 응답 전까지 콜백 화면에 머물러야 한다.
    expectPathname('/oauth/callback/kakao');
    expect(
      screen.getByRole('heading', { level: 1, name: SOCIAL_LOGIN_MESSAGES.signingIn }),
    ).toBeInTheDocument();
    await waitFor(() => expectPathname('/home'));
    // 로그인 뒤 도착한 홈의 소비자 헤더가 분류 목록(GET /categories)을 부르므로(ROC-36) 로그인 콜백 요청만 센다.
    expect(server?.calls.filter((call) => call.url !== '/categories')).toHaveLength(1);
    expect(sessionAuthSource.getSnapshot()).toMatchObject({ status: 'authenticated' });
  });

  it('ROC-27: 보호 화면에서 로그인을 시작했으면 그 화면으로 돌아간다', async () => {
    replyWith({ status: 200, data: EXISTING_MEMBER });
    const { path } = startedCallbackPath('kakao', { returnTo: '/my' });

    renderWithRouteSource(path, sessionAuthSource);

    await waitFor(() => expectPathname('/my'));
  });

  it('ROC-27: 신규 회원이면 signupToken을 보관하고 추가 정보 입력(/join)으로 간다', async () => {
    replyWith({
      status: 200,
      data: { signupToken: 'signup-1', isNew: true, profileComplete: false },
    });
    const { path } = startedCallbackPath('kakao');

    renderWithRouteSource(path, sessionAuthSource);

    await waitFor(() => expectPathname('/join'));
    expect(readSignupToken()).toBe('signup-1');
    expect(
      screen.getByRole('heading', { level: 1, name: '연령대와 성별을 알려 주세요' }),
    ).toBeInTheDocument();
  });

  it('ROC-27: 백엔드 응답을 기다리는 동안 로그인 중 화면을 보인다', async () => {
    replyWith({ status: 200, data: EXISTING_MEMBER });
    const { path } = startedCallbackPath('kakao');

    renderWithRouteSource(path, sessionAuthSource);

    expect(
      screen.getByRole('heading', { level: 1, name: SOCIAL_LOGIN_MESSAGES.signingIn }),
    ).toBeInTheDocument();
    await waitFor(() => expectPathname('/home'));
  });

  it('ROC-27: state가 다르면 백엔드를 부르지 않고 /login에서 문구를 보인다', async () => {
    replyWith({ status: 200, data: EXISTING_MEMBER });
    startedCallbackPath('kakao');

    renderWithRouteSource('/oauth/callback/kakao?code=code-1&state=forged', sessionAuthSource);

    await waitFor(() => expectPathname('/login'));
    expect(server?.calls).toHaveLength(0);
    expect(screen.getByText(SOCIAL_LOGIN_MESSAGES.callback.stateMismatch)).toBeInTheDocument();
  });

  it('ROC-27: 콜백 실패 문구는 한 번 보인 뒤 history 상태에서 지워 새로고침하면 다시 보이지 않는다', async () => {
    startedCallbackPath('kakao');

    renderWithRouteSource('/oauth/callback/kakao?code=code-1&state=forged', sessionAuthSource);

    await waitFor(() => expectPathname('/login'));
    expect(screen.getByText(SOCIAL_LOGIN_MESSAGES.callback.stateMismatch)).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByTestId(LOCATION_STATE_TEST_ID)).toHaveTextContent('null'),
    );
    // 지운 뒤에도 지금 화면의 문구는 유지한다.
    expect(screen.getByText(SOCIAL_LOGIN_MESSAGES.callback.stateMismatch)).toBeInTheDocument();
  });

  it('ROC-27: 콜백 실패 문구는 다음 제공자를 고르면 사라진다', async () => {
    startedCallbackPath('kakao');
    renderWithRouteSource('/oauth/callback/kakao?code=code-1&state=forged', sessionAuthSource);
    await waitFor(() => expectPathname('/login'));

    fireEvent.click(screen.getByRole('button', { name: '카카오로 계속하기' }));

    expect(
      screen.queryByText(SOCIAL_LOGIN_MESSAGES.callback.stateMismatch),
    ).not.toBeInTheDocument();
  });

  it('ROC-27: 제공자가 error를 돌려주면 백엔드를 부르지 않고 /login에서 문구를 보인다', async () => {
    replyWith({ status: 200, data: EXISTING_MEMBER });
    const { state } = startedCallbackPath('kakao');

    renderWithRouteSource(
      `/oauth/callback/kakao?error=access_denied&state=${state}`,
      sessionAuthSource,
    );

    await waitFor(() => expectPathname('/login'));
    expect(server?.calls).toHaveLength(0);
    expect(screen.getByText(SOCIAL_LOGIN_MESSAGES.callback.providerError)).toBeInTheDocument();
  });

  it('ROC-27: 403 ACCOUNT_WITHDRAWN이면 /login에서 서버 문구를 보인다', async () => {
    const withdrawn = '탈퇴한 계정이에요. 다른 계정으로 시작해 주세요.';
    replyWith({ status: 403, data: errorBody('ACCOUNT_WITHDRAWN', withdrawn) });
    const { path } = startedCallbackPath('kakao');

    renderWithRouteSource(path, sessionAuthSource);

    await waitFor(() => expectPathname('/login'));
    expect(screen.getByText(withdrawn)).toBeInTheDocument();
    expect(sessionAuthSource.getSnapshot()).toEqual({ status: 'anonymous' });
  });

  it('ROC-27: 400 INVALID_INPUT(인가 코드 만료 등)이면 /login에서 처음부터 다시 하라는 문구를 보인다', async () => {
    replyWith({ status: 400, data: errorBody('INVALID_INPUT', '입력값이 올바르지 않습니다.') });
    const { path } = startedCallbackPath('kakao');

    renderWithRouteSource(path, sessionAuthSource);

    await waitFor(() => expectPathname('/login'));
    expect(screen.getByText(SOCIAL_LOGIN_MESSAGES.invalidAuthorization)).toBeInTheDocument();
  });

  it('ROC-27: 500(제공자 장애)이면 /login에서 잠시 후 다시 시도 문구를 보인다', async () => {
    replyWith({ status: 500, data: errorBody('INTERNAL_ERROR', 'provider failure') });
    const { path } = startedCallbackPath('kakao');

    renderWithRouteSource(path, sessionAuthSource);

    await waitFor(() => expectPathname('/login'));
    expect(screen.getByText(RETRY_LATER_MESSAGE)).toBeInTheDocument();
  });
});

describe('소셜 로그인 콜백: 로그인 방식 기억 (ROC-39)', () => {
  it('ROC-39: 기존 회원이 로그인에 성공하면 누른 제공자를 기억한다', async () => {
    replyWith({ status: 200, data: EXISTING_MEMBER });
    const { path } = startedCallbackPath('naver');

    renderWithRouteSource(path, sessionAuthSource);

    await waitFor(() => expectPathname('/home'));
    expect(localStorage.getItem(LOGIN_PROVIDER_STORAGE_KEY)).toBe('naver');
  });

  it('ROC-39: 신규 회원(추가 정보 입력으로 이어지는 경우)도 제공자를 기억한다', async () => {
    replyWith({
      status: 200,
      data: { signupToken: 'signup-1', isNew: true, profileComplete: false },
    });
    const { path } = startedCallbackPath('kakao');

    renderWithRouteSource(path, sessionAuthSource);

    await waitFor(() => expectPathname('/join'));
    expect(localStorage.getItem(LOGIN_PROVIDER_STORAGE_KEY)).toBe('kakao');
  });

  it('ROC-39: 로그인에 실패하면 기억하지 않는다', async () => {
    replyWith({ status: 403, data: errorBody('ACCOUNT_WITHDRAWN', '탈퇴한 계정이에요.') });
    const { path } = startedCallbackPath('kakao');

    renderWithRouteSource(path, sessionAuthSource);

    await waitFor(() => expectPathname('/login'));
    expect(localStorage.getItem(LOGIN_PROVIDER_STORAGE_KEY)).toBeNull();
  });
});
