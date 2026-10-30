import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  clearSession,
  getAccessToken,
  replaceAccessToken,
  sessionAuthSource,
  signIn,
} from '../auth/session';
import { errorBody, mockApi, type MockApiCall, type MockApiReply } from '../test/mockApi';
import { ApiError } from './apiError';
import { loginCompany, logout, refreshAccessToken } from './auth';
import { apiClient, getJson } from './client';

const COMPANY = { id: 'c-1', name: '가온식품', maskedBizRegNo: '123-45-*****' };

let server: ReturnType<typeof mockApi> | undefined;

beforeEach(() => {
  clearSession();
});

afterEach(() => {
  server?.restore();
  server = undefined;
  clearSession();
});

describe('apiClient 인증 헤더 (ROC-27)', () => {
  it('ROC-27: 로그인 전에는 Authorization을 붙이지 않는다', async () => {
    server = mockApi(() => ({ status: 200 }));

    await apiClient.get('/consumers/me');

    expect(server.calls[0].headers.has('Authorization')).toBe(false);
  });

  it('ROC-27: 로그인하면 세션의 accessToken을 Bearer로 붙인다', async () => {
    server = mockApi(() => ({ status: 200 }));
    signIn({ role: 'company', accessToken: 'access-1', company: COMPANY });

    await apiClient.get('/companies/me');

    expect(server.calls[0].headers.get('Authorization')).toBe('Bearer access-1');
  });

  it('ROC-27: 요청에 Authorization을 직접 넣었으면(signupToken 등) 덮어쓰지 않는다', async () => {
    server = mockApi(() => ({ status: 200 }));
    signIn({ role: 'company', accessToken: 'access-1', company: COMPANY });

    await apiClient.put(
      '/consumers/me/profile',
      {},
      { headers: { Authorization: 'Bearer signup-1' } },
    );

    expect(server.calls[0].headers.get('Authorization')).toBe('Bearer signup-1');
  });
});

describe('apiClient 401 처리: 토큰 갱신 후 재시도 (ROC-30)', () => {
  const PROTECTED_PATH = '/companies/me/products';
  const UNAUTHORIZED: MockApiReply = {
    status: 401,
    data: errorBody('UNAUTHORIZED', '로그인이 필요해요.'),
  };
  const REFRESHED: MockApiReply = {
    status: 200,
    data: { accessToken: 'new', tokenType: 'Bearer' },
  };

  /** 보호 API는 'Bearer new'만 받는다. 갱신 응답은 refreshReply로 정한다. */
  function serveWithRefresh(refreshReply: MockApiReply) {
    server = mockApi((call: MockApiCall): MockApiReply => {
      if (call.url === '/auth/refresh') return refreshReply;
      if (call.headers.get('Authorization') === 'Bearer new') {
        return { status: 200, data: { ok: true } };
      }
      return UNAUTHORIZED;
    });
    return server;
  }

  function describeCalls(calls: MockApiCall[]) {
    return calls.map((call) => `${call.url} ${String(call.headers.get('Authorization') ?? '-')}`);
  }

  beforeEach(() => {
    signIn({ role: 'company', accessToken: 'old', company: COMPANY });
  });

  it('ROC-30: 401이면 POST /auth/refresh 로 새 accessToken을 받아 저장하고 원래 요청을 한 번 다시 보낸다', async () => {
    const { calls } = serveWithRefresh(REFRESHED);

    const response = await apiClient.get(PROTECTED_PATH);

    expect(response.data).toEqual({ ok: true });
    expect(describeCalls(calls)).toEqual([
      `${PROTECTED_PATH} Bearer old`,
      '/auth/refresh Bearer old',
      `${PROTECTED_PATH} Bearer new`,
    ]);
    expect(calls[1]).toMatchObject({ method: 'POST', withCredentials: true });
    expect(getAccessToken()).toBe('new');
    expect(sessionAuthSource.getSnapshot()).toEqual({ status: 'authenticated', role: 'company' });
  });

  it('ROC-30: 동시에 여러 요청이 401이면 갱신은 한 번만 하고 모두 새 토큰으로 다시 보낸다', async () => {
    const { calls } = serveWithRefresh(REFRESHED);

    const responses = await Promise.all([
      apiClient.get(PROTECTED_PATH),
      apiClient.get('/companies/me/dashboard'),
      apiClient.post('/companies/me/products', { name: '비빔면' }),
    ]);

    expect(responses.map((response) => response.status)).toEqual([200, 200, 200]);
    expect(calls.filter((call) => call.url === '/auth/refresh')).toHaveLength(1);
    const retried = calls.filter((call) => call.headers.get('Authorization') === 'Bearer new');
    expect(retried).toHaveLength(3);
    expect(retried.find((call) => call.method === 'POST')?.body).toEqual({ name: '비빔면' });
  });

  it('ROC-30: 다른 요청이 이미 갱신했으면 다시 갱신하지 않고 새 토큰으로 보낸다', async () => {
    let isFirstCall = true;
    server = mockApi((call) => {
      if (call.url === '/auth/refresh') return { status: 500 };
      if (isFirstCall) {
        isFirstCall = false;
        // 이 요청이 401을 받는 사이 다른 요청의 갱신이 끝났다.
        replaceAccessToken('new');
        return UNAUTHORIZED;
      }
      return call.headers.get('Authorization') === 'Bearer new' ? { status: 200 } : UNAUTHORIZED;
    });

    await apiClient.get(PROTECTED_PATH);

    expect(server.calls.map((call) => call.url)).toEqual([PROTECTED_PATH, PROTECTED_PATH]);
  });

  it('ROC-30: 다시 보낸 요청도 401이면 더 갱신하지 않고 401로 실패한다', async () => {
    server = mockApi((call) => (call.url === '/auth/refresh' ? REFRESHED : UNAUTHORIZED));

    await expect(getJson(PROTECTED_PATH, (data) => data)).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHORIZED',
    });
    expect(server.calls.map((call) => call.url)).toEqual([
      PROTECTED_PATH,
      '/auth/refresh',
      PROTECTED_PATH,
    ]);
  });

  it('ROC-30: 갱신도 401이면 세션을 비우고(만료) 원래 요청은 401로 실패한다', async () => {
    serveWithRefresh(UNAUTHORIZED);

    await expect(getJson(PROTECTED_PATH, (data) => data)).rejects.toMatchObject({ status: 401 });

    expect(getAccessToken()).toBeNull();
    expect(sessionAuthSource.getSnapshot()).toEqual({
      status: 'anonymous',
      signOut: { role: 'company', reason: 'expired' },
    });
  });

  it.each([
    ['ACCOUNT_SUSPENDED', '이용이 정지된 기업 계정이에요.'],
    ['ACCOUNT_WITHDRAWN', '탈퇴한 계정이에요.'],
  ])('ROC-30: 갱신이 403 %s이면 세션을 비우고 서버 문구를 함께 남긴다', async (code, message) => {
    serveWithRefresh({ status: 403, data: errorBody(code, message) });

    await expect(apiClient.get(PROTECTED_PATH)).rejects.toBeDefined();

    expect(sessionAuthSource.getSnapshot()).toEqual({
      status: 'anonymous',
      signOut: { role: 'company', reason: 'expired', message },
    });
  });

  it('ROC-30: 갱신이 다른 403이면 문구 없이 만료로 처리한다', async () => {
    serveWithRefresh({ status: 403, data: errorBody('FORBIDDEN', '권한이 없어요.') });

    await expect(apiClient.get(PROTECTED_PATH)).rejects.toBeDefined();

    expect(sessionAuthSource.getSnapshot()).toEqual({
      status: 'anonymous',
      signOut: { role: 'company', reason: 'expired' },
    });
  });

  it.each<[string, MockApiReply]>([
    ['연결 실패', 'network-error'],
    ['서버 오류', { status: 500 }],
  ])('ROC-30: 갱신이 %s면 로그인 상태를 지키고 원래 요청은 401로 실패한다', async (_, reply) => {
    serveWithRefresh(reply);

    await expect(getJson(PROTECTED_PATH, (data) => data)).rejects.toMatchObject({ status: 401 });

    expect(getAccessToken()).toBe('old');
    expect(sessionAuthSource.getSnapshot()).toEqual({ status: 'authenticated', role: 'company' });
  });

  it('ROC-30: 갱신·로그아웃 요청 자체의 401은 다시 갱신하지 않는다', async () => {
    server = mockApi(() => UNAUTHORIZED);

    await expect(refreshAccessToken()).rejects.toBeInstanceOf(ApiError);
    await expect(logout()).rejects.toBeInstanceOf(ApiError);

    expect(server.calls.map((call) => call.url)).toEqual(['/auth/refresh', '/auth/logout']);
    expect(getAccessToken()).toBe('old');
  });

  it('ROC-30: 요청이 Authorization을 직접 넣었으면(signupToken 등) 401이어도 갱신하지 않는다', async () => {
    server = mockApi(() => UNAUTHORIZED);

    await expect(
      apiClient.put('/consumers/me/profile', {}, { headers: { Authorization: 'Bearer signup-1' } }),
    ).rejects.toBeDefined();

    expect(server.calls.map((call) => call.url)).toEqual(['/consumers/me/profile']);
  });

  it('ROC-30: 비로그인 요청(로그인·가입)의 401은 갱신하지 않는다', async () => {
    clearSession();
    server = mockApi(() => ({
      status: 401,
      data: errorBody('INVALID_CREDENTIALS', '아이디 또는 비밀번호가 맞지 않아요.'),
    }));

    await expect(loginCompany({ loginId: 'gaon', password: 'wrong' })).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });

    expect(server.calls.map((call) => call.url)).toEqual(['/companies/login']);
    expect(sessionAuthSource.getSnapshot()).toEqual({ status: 'anonymous' });
  });

  it('ROC-30: 401을 받는 사이 로그아웃했으면 갱신하지 않는다', async () => {
    server = mockApi(() => {
      clearSession();
      return UNAUTHORIZED;
    });

    await expect(apiClient.get(PROTECTED_PATH)).rejects.toBeDefined();

    expect(server.calls.map((call) => call.url)).toEqual([PROTECTED_PATH]);
  });

  it('ROC-30: 401이 아닌 오류(403 FORBIDDEN)는 갱신하지 않는다', async () => {
    server = mockApi(() => ({ status: 403, data: errorBody('FORBIDDEN', '권한이 없어요.') }));

    await expect(apiClient.get(PROTECTED_PATH)).rejects.toBeDefined();

    expect(server.calls).toHaveLength(1);
  });
});
