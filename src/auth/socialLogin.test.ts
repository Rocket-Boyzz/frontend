import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OAUTH_PENDING_STORAGE_KEY, prepareOAuthLogin, verifyOAuthCallback } from './socialLogin';

const ORIGIN = window.location.origin;

function stubClientIds() {
  vi.stubEnv('VITE_OAUTH_KAKAO_CLIENT_ID', 'kakao-client');
  vi.stubEnv('VITE_OAUTH_NAVER_CLIENT_ID', 'naver-client');
  vi.stubEnv('VITE_OAUTH_GOOGLE_CLIENT_ID', 'google-client');
}

function startAndReadState(provider: 'kakao' | 'naver' | 'google', returnTo: string | null = null) {
  const result = prepareOAuthLogin(provider, returnTo);
  if (!result.ok) throw new Error('client id가 없습니다.');
  const url = new URL(result.authorizeUrl);
  return { url, state: url.searchParams.get('state') ?? '' };
}

afterEach(() => {
  vi.unstubAllEnvs();
  sessionStorage.clear();
});

describe('소셜 로그인 시작 (ROC-27)', () => {
  beforeEach(stubClientIds);

  it('ROC-27: 카카오 인가 주소에 code 응답·client_id·콜백 주소·state를 넣고 scope는 넣지 않는다', () => {
    const { url, state } = startAndReadState('kakao');

    expect(`${url.origin}${url.pathname}`).toBe('https://kauth.kakao.com/oauth/authorize');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      response_type: 'code',
      client_id: 'kakao-client',
      redirect_uri: `${ORIGIN}/oauth/callback/kakao`,
      state,
    });
  });

  it('ROC-27: 네이버 인가 주소', () => {
    const { url } = startAndReadState('naver');

    expect(`${url.origin}${url.pathname}`).toBe('https://nid.naver.com/oauth2.0/authorize');
    expect(url.searchParams.get('redirect_uri')).toBe(`${ORIGIN}/oauth/callback/naver`);
    expect(url.searchParams.has('scope')).toBe(false);
  });

  it('ROC-27: Google 인가 주소는 scope=openid만 요청한다', () => {
    const { url } = startAndReadState('google');

    expect(`${url.origin}${url.pathname}`).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(url.searchParams.get('scope')).toBe('openid');
  });

  it('ROC-27: state는 요청마다 새로 만든 예측하기 어려운 값이고 sessionStorage에 둔다', () => {
    const first = startAndReadState('kakao').state;
    const second = startAndReadState('kakao').state;

    expect(first).toMatch(/^[0-9a-f]{64}$/);
    expect(second).not.toBe(first);
    expect(sessionStorage.getItem(OAUTH_PENDING_STORAGE_KEY)).toContain(second);
  });

  it('ROC-27: client id가 비어 있으면 시작하지 않고 아무것도 저장하지 않는다', () => {
    vi.stubEnv('VITE_OAUTH_NAVER_CLIENT_ID', '');

    expect(prepareOAuthLogin('naver', null)).toEqual({ ok: false, reason: 'notConfigured' });
    expect(sessionStorage.getItem(OAUTH_PENDING_STORAGE_KEY)).toBeNull();
  });
});

describe('소셜 로그인 콜백 확인 (ROC-27)', () => {
  beforeEach(stubClientIds);

  it('ROC-27: state가 같으면 code와 인가 요청에 쓴 redirectUri·돌아갈 곳을 돌려준다', () => {
    const { state } = startAndReadState('naver', '/shop?category=1');

    const result = verifyOAuthCallback('naver', new URLSearchParams({ code: 'code-1', state }));

    expect(result).toEqual({
      ok: true,
      provider: 'naver',
      code: 'code-1',
      state,
      redirectUri: `${ORIGIN}/oauth/callback/naver`,
      returnTo: '/shop?category=1',
    });
  });

  it('ROC-27: 저장한 state는 한 번만 쓴다', () => {
    const { state } = startAndReadState('kakao');
    const params = new URLSearchParams({ code: 'code-1', state });
    verifyOAuthCallback('kakao', params);

    expect(verifyOAuthCallback('kakao', params)).toEqual({ ok: false, reason: 'stateMismatch' });
  });

  it('ROC-27: state가 다르면 stateMismatch', () => {
    startAndReadState('kakao');

    expect(
      verifyOAuthCallback('kakao', new URLSearchParams({ code: 'code-1', state: 'forged' })),
    ).toEqual({ ok: false, reason: 'stateMismatch' });
  });

  it('ROC-27: 시작한 제공자와 콜백 제공자가 다르면 stateMismatch', () => {
    const { state } = startAndReadState('kakao');

    expect(verifyOAuthCallback('naver', new URLSearchParams({ code: 'code-1', state }))).toEqual({
      ok: false,
      reason: 'stateMismatch',
    });
  });

  it('ROC-27: 시작 기록이 없으면 stateMismatch', () => {
    expect(
      verifyOAuthCallback('kakao', new URLSearchParams({ code: 'code-1', state: 'any' })),
    ).toEqual({ ok: false, reason: 'stateMismatch' });
  });

  it('ROC-27: 제공자가 error를 돌려주면(동의 취소 등) providerError', () => {
    const { state } = startAndReadState('google');

    expect(
      verifyOAuthCallback('google', new URLSearchParams({ error: 'access_denied', state })),
    ).toEqual({ ok: false, reason: 'providerError' });
  });

  it('ROC-27: code가 없으면 missingCode', () => {
    const { state } = startAndReadState('google');

    expect(verifyOAuthCallback('google', new URLSearchParams({ state }))).toEqual({
      ok: false,
      reason: 'missingCode',
    });
  });

  it('ROC-27: 지원하지 않는 제공자 주소면 unsupportedProvider', () => {
    expect(verifyOAuthCallback('apple', new URLSearchParams({ code: 'c', state: 's' }))).toEqual({
      ok: false,
      reason: 'unsupportedProvider',
    });
  });

  it('ROC-27: 외부 주소로 읽히는 돌아갈 곳은 버린다', () => {
    const { state } = startAndReadState('kakao', '//evil.example');

    const result = verifyOAuthCallback('kakao', new URLSearchParams({ code: 'c', state }));

    expect(result).toMatchObject({ ok: true, returnTo: null });
  });
});
