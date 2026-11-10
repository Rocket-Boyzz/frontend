import { afterEach, describe, expect, it } from 'vitest';
import { errorBody, mockApi } from '../test/mockApi';
import { ApiError, CLIENT_ERROR_CODES } from './apiError';
import {
  checkCompanyBizNo,
  completeConsumerSignup,
  getMyConsumerProfile,
  loginCompany,
  loginConsumerWithOAuth,
  loginOperator,
  logout,
  refreshAccessToken,
  signupCompany,
} from './auth';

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

  it('ROC-245: 기업 번호 확인은 POST /companies/bizno-check 로 회사명·번호를 보내 가린 번호를 받는다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { available: true, maskedBizRegNo: '123-45-*****' },
    }));

    const response = await checkCompanyBizNo({ name: '가온식품', bizRegNo: '1234567890' });

    expect(server.calls[0]).toMatchObject({
      method: 'POST',
      url: '/companies/bizno-check',
      body: { name: '가온식품', bizRegNo: '1234567890' },
    });
    expect(response).toEqual({ available: true, maskedBizRegNo: '123-45-*****' });
  });

  it('ROC-245: 이미 가입된 번호는 409 BIZ_REG_NO_TAKEN ApiError로 던진다', async () => {
    server = mockApi(() => ({
      status: 409,
      data: errorBody('BIZ_REG_NO_TAKEN', '이미 가입된 사업자등록번호입니다.'),
    }));

    await expect(
      checkCompanyBizNo({ name: '가온식품', bizRegNo: '1234567890' }),
    ).rejects.toMatchObject({
      status: 409,
      code: 'BIZ_REG_NO_TAKEN',
      message: '이미 가입된 사업자등록번호입니다.',
    });
  });

  it.each([
    ['available이 true가 아닌', { available: false, maskedBizRegNo: '123-45-*****' }],
    ['maskedBizRegNo가 없는', { available: true }],
    ['bizRegNo(이전 이름)만 있는', { available: true, bizRegNo: '123-45-*****' }],
  ])('ROC-245: %s 200 응답은 UNEXPECTED_RESPONSE로 실패한다', async (_name, data) => {
    server = mockApi(() => ({ status: 200, data }));

    await expect(
      checkCompanyBizNo({ name: '가온식품', bizRegNo: '1234567890' }),
    ).rejects.toMatchObject({ code: CLIENT_ERROR_CODES.unexpectedResponse, status: 200 });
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
      redirectUri: 'http://localhost/oauth/callback/naver',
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
      redirectUri: 'http://localhost/oauth/callback/kakao',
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

describe('토큰 갱신·로그아웃·내 정보 API (ROC-30)', () => {
  it('ROC-30: 토큰 갱신은 본문 없이 POST /auth/refresh 로 쿠키만 보내고 새 accessToken을 돌려준다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { accessToken: 'new-access', tokenType: 'Bearer' },
    }));

    const response = await refreshAccessToken();

    expect(server.calls[0]).toMatchObject({
      method: 'POST',
      url: '/auth/refresh',
      body: undefined,
      withCredentials: true,
    });
    expect(response).toEqual({ accessToken: 'new-access', tokenType: 'Bearer' });
  });

  it('ROC-30: 갱신 응답에 accessToken이 없으면 UNEXPECTED_RESPONSE로 실패한다', async () => {
    server = mockApi(() => ({ status: 200, data: { tokenType: 'Bearer' } }));

    await expect(refreshAccessToken()).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
    });
  });

  it('ROC-30: 갱신 거절(403 ACCOUNT_SUSPENDED)은 서버 문구를 담은 ApiError로 던진다', async () => {
    server = mockApi(() => ({
      status: 403,
      data: errorBody('ACCOUNT_SUSPENDED', '이용이 정지된 계정이에요.'),
    }));

    await expect(refreshAccessToken()).rejects.toMatchObject({
      status: 403,
      code: 'ACCOUNT_SUSPENDED',
      message: '이용이 정지된 계정이에요.',
    });
  });

  it('ROC-30: 로그아웃은 POST /auth/logout 을 부르고 204를 받는다', async () => {
    server = mockApi(() => ({ status: 204 }));

    await expect(logout()).resolves.toBeUndefined();

    expect(server.calls[0]).toMatchObject({
      method: 'POST',
      url: '/auth/logout',
      withCredentials: true,
    });
  });

  it('ROC-30: 내 정보는 GET /consumers/me 이고, 넘긴 accessToken을 Bearer로 붙인다', async () => {
    const profile = {
      id: 'u-1',
      nickname: '장보는곰',
      ageGroup: '30대',
      gender: 'FEMALE',
      profileComplete: true,
    };
    server = mockApi(() => ({ status: 200, data: profile }));

    const response = await getMyConsumerProfile('restored-access');

    expect(server.calls[0]).toMatchObject({ method: 'GET', url: '/consumers/me' });
    expect(server.calls[0].headers.get('Authorization')).toBe('Bearer restored-access');
    expect(response).toEqual(profile);
  });

  it('ROC-30: 내 정보 응답에 id나 profileComplete가 없으면 UNEXPECTED_RESPONSE로 실패한다', async () => {
    server = mockApi(() => ({ status: 200, data: { id: 'u-1', nickname: '곰' } }));

    await expect(getMyConsumerProfile('a')).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
    });
  });
});

describe('소비자 가입 완료 API (ROC-29)', () => {
  const SIGNED_UP = {
    id: 'u-1',
    nickname: '장보는곰',
    ageGroup: '20대',
    gender: '여',
    profileComplete: true,
    accessToken: 'access-1',
    tokenType: 'Bearer',
  };

  it('ROC-29: PUT /consumers/me/profile 로 닉네임·연령대·성별을 보내고 signupToken을 Bearer로 붙인다', async () => {
    server = mockApi(() => ({ status: 200, data: SIGNED_UP }));

    const response = await completeConsumerSignup('signup-1', {
      nickname: '장보는곰',
      ageGroup: '20대',
      gender: '여',
    });

    expect(server.calls[0]).toMatchObject({
      method: 'PUT',
      url: '/consumers/me/profile',
      body: { nickname: '장보는곰', ageGroup: '20대', gender: '여' },
      withCredentials: true,
    });
    expect(server.calls[0].headers.get('Authorization')).toBe('Bearer signup-1');
    expect(response).toEqual({
      accessToken: 'access-1',
      tokenType: 'Bearer',
      profileComplete: true,
      consumer: { id: 'u-1', nickname: '장보는곰', ageGroup: '20대', gender: '여' },
    });
  });

  it('ROC-29: 응답에 accessToken이나 id가 없으면 UNEXPECTED_RESPONSE로 실패한다', async () => {
    server = mockApi(() => ({ status: 200, data: { ...SIGNED_UP, accessToken: undefined } }));

    await expect(
      completeConsumerSignup('signup-1', { nickname: '곰', ageGroup: '20대', gender: '여' }),
    ).rejects.toMatchObject({ code: CLIENT_ERROR_CODES.unexpectedResponse });
  });

  it('ROC-29: 가입용 토큰이 거절되면(401) 갱신·재시도 없이 그대로 실패한다', async () => {
    server = mockApi(() => ({
      status: 401,
      data: errorBody('UNAUTHORIZED', '인증이 필요합니다.'),
    }));

    await expect(
      completeConsumerSignup('expired', { nickname: '곰', ageGroup: '20대', gender: '여' }),
    ).rejects.toMatchObject({ status: 401, code: 'UNAUTHORIZED' });
    expect(server.calls).toHaveLength(1);
  });
});
