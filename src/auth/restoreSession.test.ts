import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { errorBody, type MockApiReply } from '../test/mockApi';
import { makeAccessToken } from '../test/accessTokens';

/*
 * 세션은 모듈 변수라, 앱 시작(초기 loading)부터 확인하려고 테스트마다 모듈을 새로 불러온다.
 * mockApi도 새로 불러온 apiClient를 바꿔야 하므로 함께 다시 불러온다.
 */
async function loadModules() {
  const session = await import('./session');
  const { restoreSession, RESTORE_TIMEOUT_MS } = await import('./restoreSession');
  const { mockApi } = await import('../test/mockApi');
  const signupToken = await import('./signupToken');
  return { session, restoreSession, RESTORE_TIMEOUT_MS, mockApi, signupToken };
}

type Modules = Awaited<ReturnType<typeof loadModules>>;

let modules: Modules;
let server: ReturnType<Modules['mockApi']> | undefined;

const CONSUMER_ID = 'u-1';
const PROFILE = {
  id: CONSUMER_ID,
  nickname: '장보는곰',
  ageGroup: '30대',
  gender: 'FEMALE',
  profileComplete: true,
};

function serve(routes: Record<string, MockApiReply>) {
  server = modules.mockApi((call) => routes[`${call.method} ${call.url}`] ?? { status: 404 });
  return server;
}

beforeEach(async () => {
  vi.resetModules();
  modules = await loadModules();
});

afterEach(() => {
  vi.useRealTimers();
  server?.restore();
  server = undefined;
  sessionStorage.clear();
  vi.restoreAllMocks();
});

describe('새로고침 복원 (ROC-30)', () => {
  it('ROC-30: 앱이 시작하면 복원이 끝날 때까지 loading이다', () => {
    expect(modules.session.sessionAuthSource.getSnapshot()).toEqual({ status: 'loading' });
    expect(modules.session.getAccessToken()).toBeNull();
  });

  it('ROC-30: 소비자는 갱신한 토큰으로 GET /consumers/me 를 불러 닉네임·profileComplete까지 채운다', async () => {
    const accessToken = makeAccessToken({ role: 'consumer', sub: CONSUMER_ID });
    const { calls } = serve({
      'POST /auth/refresh': { status: 200, data: { accessToken, tokenType: 'Bearer' } },
      'GET /consumers/me': { status: 200, data: PROFILE },
    });

    await modules.restoreSession();

    expect(calls.map((call) => `${call.method} ${call.url}`)).toEqual([
      'POST /auth/refresh',
      'GET /consumers/me',
    ]);
    expect(calls[1].headers.get('Authorization')).toBe(`Bearer ${accessToken}`);
    expect(modules.session.sessionAuthSource.getSnapshot()).toEqual({
      status: 'authenticated',
      role: 'consumer',
      profileComplete: true,
    });
    expect(modules.session.getSession()).toEqual({
      role: 'consumer',
      accessToken,
      profileComplete: true,
      consumer: { id: CONSUMER_ID, nickname: '장보는곰', ageGroup: '30대', gender: 'FEMALE' },
    });
  });

  it.each([
    ['company', { company: { id: 'c-1' } }],
    ['operator', { operator: { id: 'c-1' } }],
  ] as const)(
    'ROC-30: %s는 /me 없이 accessToken의 역할·계정 id만으로 로그인 상태가 된다',
    async (role, summary) => {
      const accessToken = makeAccessToken({ role, sub: 'c-1' });
      const { calls } = serve({
        'POST /auth/refresh': { status: 200, data: { accessToken, tokenType: 'Bearer' } },
      });

      await modules.restoreSession();

      expect(calls).toHaveLength(1);
      expect(modules.session.sessionAuthSource.getSnapshot()).toEqual({
        status: 'authenticated',
        role,
      });
      expect(modules.session.getSession()).toEqual({ role, accessToken, ...summary });
    },
  );

  it.each<[string, MockApiReply]>([
    [
      '401 UNAUTHORIZED(쿠키 없음·만료)',
      { status: 401, data: errorBody('UNAUTHORIZED', '로그인이 필요해요.') },
    ],
    [
      '403 ACCOUNT_SUSPENDED',
      { status: 403, data: errorBody('ACCOUNT_SUSPENDED', '정지된 계정이에요.') },
    ],
    [
      '403 ACCOUNT_WITHDRAWN',
      { status: 403, data: errorBody('ACCOUNT_WITHDRAWN', '탈퇴한 계정이에요.') },
    ],
    ['연결 실패', 'network-error'],
    ['갱신 응답에 accessToken 없음', { status: 200, data: { tokenType: 'Bearer' } }],
    ['payload를 읽을 수 없는 accessToken', { status: 200, data: { accessToken: 'not-a-jwt' } }],
  ])('ROC-30: 갱신이 실패하면(%s) 비로그인으로 확정한다', async (_, reply) => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    serve({ 'POST /auth/refresh': reply });

    await modules.restoreSession();

    expect(modules.session.sessionAuthSource.getSnapshot()).toEqual({ status: 'anonymous' });
    expect(modules.session.getAccessToken()).toBeNull();
  });

  it('ROC-30: 소비자 내 정보 조회가 실패하면(403 ACCOUNT_WITHDRAWN) 비로그인으로 확정한다', async () => {
    serve({
      'POST /auth/refresh': {
        status: 200,
        data: { accessToken: makeAccessToken({ role: 'consumer' }), tokenType: 'Bearer' },
      },
      'GET /consumers/me': {
        status: 403,
        data: errorBody('ACCOUNT_WITHDRAWN', '탈퇴한 계정이에요.'),
      },
    });

    await modules.restoreSession();

    expect(modules.session.sessionAuthSource.getSnapshot()).toEqual({ status: 'anonymous' });
  });

  it('ROC-30: 복원이 끝나기 전에 로그인했으면(소셜 콜백 등) 복원 결과로 덮어쓰지 않는다', async () => {
    serve({ 'POST /auth/refresh': { status: 401, data: errorBody('UNAUTHORIZED', '') } });

    const restoring = modules.restoreSession();
    modules.session.signIn({
      role: 'operator',
      accessToken: 'fresh',
      operator: { id: 'o-1', loginId: 'admin' },
    });
    await restoring;

    expect(modules.session.sessionAuthSource.getSnapshot()).toEqual({
      status: 'authenticated',
      role: 'operator',
    });
    expect(modules.session.getAccessToken()).toBe('fresh');
  });

  it('ROC-30: 복원이 실패해도 남은 signupToken은 지우지 않는다(정리는 GuestOnlyGuard가 한다, ROC-27)', async () => {
    modules.signupToken.saveSignupToken('signup-1');
    serve({ 'POST /auth/refresh': { status: 401, data: errorBody('UNAUTHORIZED', '') } });

    await modules.restoreSession();

    expect(modules.signupToken.readSignupToken()).toBe('signup-1');
  });

  it('ROC-30: 상태가 바뀌면 구독자에게 한 번 알린다', async () => {
    serve({ 'POST /auth/refresh': { status: 401, data: errorBody('UNAUTHORIZED', '') } });
    const listener = vi.fn();
    modules.session.sessionAuthSource.subscribe(listener);

    await modules.restoreSession();

    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('새로고침 복원 시간 상한 (ROC-30)', () => {
  const consumerToken = () => makeAccessToken({ role: 'consumer', sub: CONSUMER_ID });

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('ROC-30: 상한은 5초다', () => {
    expect(modules.RESTORE_TIMEOUT_MS).toBe(5000);
  });

  it('ROC-30: 갱신 응답이 상한 안에 오지 않으면 요청을 취소하고 비로그인으로 확정한다', async () => {
    const { calls } = serve({ 'POST /auth/refresh': 'no-response' });

    const restoring = modules.restoreSession();
    await vi.advanceTimersByTimeAsync(modules.RESTORE_TIMEOUT_MS - 1);
    expect(modules.session.sessionAuthSource.getSnapshot()).toEqual({ status: 'loading' });

    await vi.advanceTimersByTimeAsync(1);
    await restoring;

    expect(modules.session.sessionAuthSource.getSnapshot()).toEqual({ status: 'anonymous' });
    expect(calls[0].signal?.aborted).toBe(true);
  });

  it('ROC-30: 상한은 갱신과 내 정보 조회를 합친 시간이다', async () => {
    const { calls } = serve({
      'POST /auth/refresh': {
        status: 200,
        data: { accessToken: consumerToken(), tokenType: 'Bearer' },
        delayMs: 3000,
      },
      'GET /consumers/me': { status: 200, data: PROFILE, delayMs: 3000 },
    });

    const restoring = modules.restoreSession();
    await vi.advanceTimersByTimeAsync(modules.RESTORE_TIMEOUT_MS);
    await restoring;

    expect(calls.map((call) => call.url)).toEqual(['/auth/refresh', '/consumers/me']);
    expect(modules.session.sessionAuthSource.getSnapshot()).toEqual({ status: 'anonymous' });
    expect(calls[1].signal?.aborted).toBe(true);
  });

  it('ROC-30: 상한 안에 끝나면 그대로 로그인 상태가 된다', async () => {
    serve({
      'POST /auth/refresh': {
        status: 200,
        data: { accessToken: consumerToken(), tokenType: 'Bearer' },
        delayMs: 2000,
      },
      'GET /consumers/me': { status: 200, data: PROFILE, delayMs: 2000 },
    });

    const restoring = modules.restoreSession();
    await vi.advanceTimersByTimeAsync(4000);
    await restoring;

    expect(modules.session.sessionAuthSource.getSnapshot()).toEqual({
      status: 'authenticated',
      role: 'consumer',
      profileComplete: true,
    });
  });
});
