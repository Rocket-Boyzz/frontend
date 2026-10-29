import { afterEach, describe, expect, it } from 'vitest';
import { errorBody, mockApi } from '../test/mockApi';
import { ApiError, CLIENT_ERROR_CODES } from './apiError';
import { loginCompany, loginConsumerWithOAuth, loginOperator, signupCompany } from './auth';

const COMPANY = { id: 'c-1', name: '가온식품', maskedBizRegNo: '123-45-*****' };

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
});

describe('가입·로그인 API (ROC-27)', () => {
  it('ROC-27: 모든 요청은 {VITE_API_BASE_URL}/api/v1 아래로, 쿠키를 받을 수 있게 보낸다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { accessToken: 'a', tokenType: 'Bearer', company: COMPANY },
    }));

    await loginCompany({ loginId: 'gaon', password: 'password1' });

    // vite.config.ts test.env의 VITE_API_BASE_URL
    expect(server.calls[0].baseURL).toBe('http://api.test/api/v1');
    expect(server.calls[0].withCredentials).toBe(true);
  });

  it('ROC-27: 기업 로그인은 POST /companies/login 으로 아이디·비밀번호를 보낸다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { accessToken: 'a', tokenType: 'Bearer', company: COMPANY },
    }));

    const response = await loginCompany({ loginId: 'gaon', password: 'password1' });

    expect(server.calls[0]).toMatchObject({
      method: 'POST',
      url: '/companies/login',
      body: { loginId: 'gaon', password: 'password1' },
    });
    expect(response).toEqual({ accessToken: 'a', tokenType: 'Bearer', company: COMPANY });
  });

  it('ROC-27: 기업 가입은 POST /companies 로 다섯 항목을 보낸다', async () => {
    server = mockApi(() => ({
      status: 201,
      data: { accessToken: 'a', tokenType: 'Bearer', company: COMPANY },
    }));
    const body = {
      name: '가온식품',
      bizRegNo: '1234567890',
      loginId: 'gaon_food',
      password: 'password1',
      passwordConfirm: 'password1',
    };

    await signupCompany(body);

    expect(server.calls[0]).toMatchObject({ method: 'POST', url: '/companies', body });
  });

  it('ROC-27: 운영자 로그인은 POST /operators/login', async () => {
    const operator = { id: 'o-1', loginId: 'admin' };
    server = mockApi(() => ({
      status: 200,
      data: { accessToken: 'a', tokenType: 'Bearer', operator },
    }));

    const response = await loginOperator({ loginId: 'admin', password: 'password1' });

    expect(server.calls[0]).toMatchObject({ method: 'POST', url: '/operators/login' });
    expect(response.operator).toEqual(operator);
  });

  it('ROC-27: 소비자 소셜 로그인은 POST /consumers/oauth/{provider} — 기존 회원 응답', async () => {
    const consumer = { id: 'u-1', nickname: '장보기', ageGroup: '30대', gender: '여' };
    server = mockApi(() => ({
      status: 200,
      data: {
        accessToken: 'a',
        tokenType: 'Bearer',
        consumer,
        isNew: false,
        profileComplete: true,
      },
    }));
    const body = {
      code: 'code-1',
      redirectUri: 'http://localhost/login/callback/naver',
      state: 's',
    };

    const response = await loginConsumerWithOAuth('naver', body);

    expect(server.calls[0]).toMatchObject({ method: 'POST', url: '/consumers/oauth/naver', body });
    expect(response).toEqual({
      isNew: false,
      profileComplete: true,
      accessToken: 'a',
      tokenType: 'Bearer',
      consumer,
    });
  });

  it('ROC-27: 소비자 소셜 로그인 — 신규 회원 응답은 signupToken만 있다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { signupToken: 'signup-1', isNew: true, profileComplete: false },
    }));

    const response = await loginConsumerWithOAuth('kakao', {
      code: 'code-1',
      redirectUri: 'http://localhost/login/callback/kakao',
    });

    expect(response).toEqual({ isNew: true, profileComplete: false, signupToken: 'signup-1' });
  });

  it('ROC-27: 성공 응답에 accessToken이 없으면 UNEXPECTED_RESPONSE로 실패한다', async () => {
    server = mockApi(() => ({ status: 200, data: { tokenType: 'Bearer', company: COMPANY } }));

    await expect(loginCompany({ loginId: 'gaon', password: 'password1' })).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
      status: 200,
    });
  });

  it('ROC-27: 서버 오류는 ApiError로 바꿔 던진다', async () => {
    server = mockApi(() => ({
      status: 401,
      data: errorBody('INVALID_CREDENTIALS', '아이디 또는 비밀번호가 맞지 않아요.'),
    }));

    const result = loginCompany({ loginId: 'gaon', password: 'wrong' });

    await expect(result).rejects.toBeInstanceOf(ApiError);
    await expect(result).rejects.toMatchObject({ status: 401, code: 'INVALID_CREDENTIALS' });
  });
});
