import { describe, expect, it } from 'vitest';
import { ApiError, CLIENT_ERROR_CODES, RETRY_LATER_MESSAGE } from '../../api/apiError';
import {
  mapBizNoCheckError,
  mapSignupError,
  normalizeBizRegNo,
  SIGNUP_VALIDATION_MESSAGES,
  validateAccountValues,
  validateCompanyValues,
} from './bizSignupForm';

const VALID_ACCOUNT = { loginId: 'gaon_food', password: 'password1', passwordConfirm: 'password1' };

describe('기업 가입 1단계 검사 (ROC-27)', () => {
  it('ROC-27: 회사명이 공백뿐이면 name 오류', () => {
    expect(validateCompanyValues({ name: '  ', bizRegNo: '1234567890' })).toEqual({
      name: SIGNUP_VALIDATION_MESSAGES.name,
    });
  });

  it.each(['123456789', '12345678901', '12345abcde', ''])(
    'ROC-27: 사업자등록번호 %s 는 하이픈을 지워도 숫자 10자리가 아니라 오류',
    (bizRegNo) => {
      expect(validateCompanyValues({ name: '가온식품', bizRegNo })).toEqual({
        bizRegNo: SIGNUP_VALIDATION_MESSAGES.bizRegNo,
      });
    },
  );

  it('ROC-27: 하이픈이 있어도 숫자 10자리면 통과', () => {
    expect(validateCompanyValues({ name: '가온식품', bizRegNo: '123-45-67890' })).toEqual({});
    expect(normalizeBizRegNo(' 123-45-67890 ')).toBe('1234567890');
  });
});

describe('기업 가입 2단계 검사 (ROC-27)', () => {
  it('ROC-27: 규칙에 맞으면 오류 없음', () => {
    expect(validateAccountValues(VALID_ACCOUNT)).toEqual({});
  });

  it.each(['abc', 'Gaon_food', 'gaon-food', 'a'.repeat(21)])(
    'ROC-27: 아이디 %s 는 영문 소문자·숫자·밑줄 4~20자가 아니라 오류',
    (loginId) => {
      expect(validateAccountValues({ ...VALID_ACCOUNT, loginId })).toEqual({
        loginId: SIGNUP_VALIDATION_MESSAGES.loginId,
      });
    },
  );

  it('ROC-27: 비밀번호 8자 미만, 확인 불일치는 각 칸 오류', () => {
    expect(
      validateAccountValues({ loginId: 'gaon_food', password: 'short', passwordConfirm: 'other' }),
    ).toEqual({
      password: SIGNUP_VALIDATION_MESSAGES.password,
      passwordConfirm: SIGNUP_VALIDATION_MESSAGES.passwordConfirm,
    });
  });
});

describe('기업 가입 서버 오류 → 필드 (ROC-27)', () => {
  function apiError(status: number, code: string, message = `${code} 문구`) {
    return new ApiError({ status, code, message });
  }

  it.each([
    ['COMPANY_NAME_REQUIRED', 400, 'company', 'name'],
    ['INVALID_BIZ_REG_NO', 400, 'company', 'bizRegNo'],
    ['BIZ_REG_NO_TAKEN', 409, 'company', 'bizRegNo'],
    ['INVALID_LOGIN_ID', 400, 'account', 'loginId'],
    ['LOGIN_ID_TAKEN', 409, 'account', 'loginId'],
    ['PASSWORD_TOO_SHORT', 400, 'account', 'password'],
    ['PASSWORD_MISMATCH', 400, 'account', 'passwordConfirm'],
  ] as const)('ROC-27: %s(%i) → %s 단계 %s 칸에 서버 문구', (code, status, step, field) => {
    expect(mapSignupError(apiError(status, code))).toEqual({
      step,
      fieldErrors: { [field]: `${code} 문구` },
    });
  });

  it('ROC-27: 코드로 칸을 못 찾으면 details.fields의 field로 칸에 연결한다(INVALID_INPUT)', () => {
    const error = new ApiError({
      status: 400,
      code: 'INVALID_INPUT',
      message: '입력값을 확인해 주세요.',
      details: {
        fields: [
          { field: 'loginId', reason: '아이디 형식이 맞지 않아요.' },
          { field: 'password', reason: '비밀번호가 너무 짧아요.' },
          { field: 'unknownField', reason: '무시' },
        ],
      },
    });

    expect(mapSignupError(error)).toEqual({
      step: 'account',
      fieldErrors: { loginId: '아이디 형식이 맞지 않아요.', password: '비밀번호가 너무 짧아요.' },
    });
  });

  it('ROC-27: details.fields에 회사 정보 칸이 있으면 1단계로 돌아간다', () => {
    const error = new ApiError({
      status: 400,
      code: 'INVALID_INPUT',
      message: '입력값을 확인해 주세요.',
      details: { fields: [{ field: 'bizRegNo', reason: '숫자 10자리여야 해요.' }] },
    });

    expect(mapSignupError(error)).toEqual({
      step: 'company',
      fieldErrors: { bizRegNo: '숫자 10자리여야 해요.' },
    });
  });

  it('ROC-27: details.fields가 화면 칸과 하나도 맞지 않으면 폼 위 문구', () => {
    const error = new ApiError({
      status: 400,
      code: 'INVALID_INPUT',
      message: '입력값을 확인해 주세요.',
      details: { fields: [{ field: 'other', reason: 'x' }] },
    });

    expect(mapSignupError(error)).toEqual({
      step: 'account',
      errorMessage: '입력값을 확인해 주세요.',
    });
  });

  it('ROC-27: 필드에 속하지 않는 오류(429)는 2단계 폼 위 문구', () => {
    const error = apiError(429, 'TOO_MANY_REQUESTS', '요청이 너무 많아요.');

    expect(mapSignupError(error)).toEqual({ step: 'account', errorMessage: '요청이 너무 많아요.' });
  });

  it('ROC-27: 연결 실패는 다시 시도 문구', () => {
    const error = new ApiError({ status: null, code: CLIENT_ERROR_CODES.network, message: '' });

    expect(mapSignupError(error)).toEqual({ step: 'account', errorMessage: RETRY_LATER_MESSAGE });
  });
});

describe('기업 가입 번호 확인 오류 → 1단계 표시 (ROC-245)', () => {
  it.each([
    ['COMPANY_NAME_REQUIRED', 400, 'name'],
    ['INVALID_BIZ_REG_NO', 400, 'bizRegNo'],
    ['BIZ_REG_NO_TAKEN', 409, 'bizRegNo'],
  ] as const)(
    'ROC-245: %s(%i) → %s 칸에 서버 문구(가입 API와 같은 대응)',
    (code, status, field) => {
      const error = new ApiError({ status, code, message: `${code} 문구` });

      expect(mapBizNoCheckError(error)).toEqual({ fieldErrors: { [field]: `${code} 문구` } });
    },
  );

  it('ROC-245: 번호 확인이 돌려줄 수 없는 2단계 칸 오류(LOGIN_ID_TAKEN)는 칸이 아니라 폼 위 문구로 보인다', () => {
    const error = new ApiError({
      status: 409,
      code: 'LOGIN_ID_TAKEN',
      message: '이미 쓰는 아이디',
    });

    expect(mapBizNoCheckError(error)).toEqual({ errorMessage: '이미 쓰는 아이디' });
  });

  it('ROC-245: 칸에 속하지 않는 오류(429)는 폼 위 문구', () => {
    const error = new ApiError({
      status: 429,
      code: 'TOO_MANY_REQUESTS',
      message: '요청이 너무 많아요.',
    });

    expect(mapBizNoCheckError(error)).toEqual({ errorMessage: '요청이 너무 많아요.' });
  });

  it('ROC-245: 연결 실패는 다시 시도 문구', () => {
    const error = new ApiError({ status: null, code: CLIENT_ERROR_CODES.network, message: '' });

    expect(mapBizNoCheckError(error)).toEqual({ errorMessage: RETRY_LATER_MESSAGE });
  });
});
