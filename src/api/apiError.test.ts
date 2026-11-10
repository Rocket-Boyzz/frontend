import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  CLIENT_ERROR_CODES,
  getApiErrorMessage,
  RETRY_LATER_MESSAGE,
  toApiError,
} from './apiError';

const SECRET_PASSWORD = 'secret-password-1234';

function requestConfig(): InternalAxiosRequestConfig {
  return {
    headers: new AxiosHeaders(),
    // 실패한 요청의 본문. 변환된 오류에 비밀번호 원문이 남으면 안 된다.
    data: JSON.stringify({ loginId: 'gaon', password: SECRET_PASSWORD }),
  };
}

function responseError(status: number, data: unknown, headers: Record<string, string> = {}) {
  const config = requestConfig();
  return new AxiosError('Request failed', AxiosError.ERR_BAD_RESPONSE, config, null, {
    status,
    statusText: '',
    headers,
    config,
    data,
  });
}

describe('toApiError (ROC-27)', () => {
  it('ROC-27: 공통 오류 형식 응답을 상태·코드·문구·requestId로 바꾼다', () => {
    const error = toApiError(
      responseError(401, {
        error: {
          code: 'INVALID_CREDENTIALS',
          message: '아이디 또는 비밀번호가 맞지 않아요.',
          requestId: 'req_1',
        },
      }),
    );

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 401,
      code: 'INVALID_CREDENTIALS',
      message: '아이디 또는 비밀번호가 맞지 않아요.',
      requestId: 'req_1',
    });
  });

  it('ROC-27: 입력 오류의 details.fields 중 형식이 맞는 항목만 남긴다', () => {
    const error = toApiError(
      responseError(400, {
        error: {
          code: 'INVALID_INPUT',
          message: '입력값을 확인해 주세요.',
          requestId: 'req_2',
          details: { fields: [{ field: 'code', reason: 'required' }, { field: 1 }, 'x'] },
        },
      }),
    );

    expect(error.details?.fields).toEqual([{ field: 'code', reason: 'required' }]);
  });

  it('ROC-27: 응답이 없으면(네트워크 오류) NETWORK_ERROR, 상태 없음', () => {
    const error = toApiError(
      new AxiosError('Network Error', AxiosError.ERR_NETWORK, requestConfig(), {}),
    );

    expect(error).toMatchObject({ status: null, code: CLIENT_ERROR_CODES.network });
  });

  it('ROC-27: 시간 초과도 NETWORK_ERROR로 구분한다', () => {
    const error = toApiError(
      new AxiosError('timeout of 10000ms exceeded', AxiosError.ECONNABORTED, requestConfig(), {}),
    );

    expect(error.code).toBe(CLIENT_ERROR_CODES.network);
  });

  it('ROC-32: 시간 초과는 isTimeout으로 따로 알린다(코드는 NETWORK_ERROR 그대로)', () => {
    const timeout = toApiError(
      new AxiosError('timeout of 10000ms exceeded', AxiosError.ECONNABORTED, requestConfig(), {}),
    );
    const timedOut = toApiError(
      new AxiosError('timeout', AxiosError.ETIMEDOUT, requestConfig(), {}),
    );
    const network = toApiError(
      new AxiosError('Network Error', AxiosError.ERR_NETWORK, requestConfig(), {}),
    );

    expect(timeout.isTimeout).toBe(true);
    expect(timedOut.isTimeout).toBe(true);
    expect(network.isTimeout).toBe(false);
  });

  it('ROC-27: 공통 오류 형식이 아닌 응답은 UNEXPECTED_RESPONSE, 상태는 유지한다', () => {
    const error = toApiError(responseError(502, '<html>Bad Gateway</html>'));

    expect(error).toMatchObject({ status: 502, code: CLIENT_ERROR_CODES.unexpectedResponse });
  });

  it('ROC-27: axios 오류가 아니면 UNKNOWN_ERROR', () => {
    expect(toApiError(new TypeError('x')).code).toBe(CLIENT_ERROR_CODES.unknown);
  });

  it('ROC-27: 이미 ApiError면 그대로 돌려준다', () => {
    const error = new ApiError({ status: 409, code: 'LOGIN_ID_TAKEN', message: '중복' });

    expect(toApiError(error)).toBe(error);
  });

  it('ROC-27: 변환한 오류에 요청 본문(비밀번호 원문)을 남기지 않는다', () => {
    const error = toApiError(responseError(500, '...'));

    expect(JSON.stringify(error)).not.toContain(SECRET_PASSWORD);
    expect(String(error.stack)).not.toContain(SECRET_PASSWORD);
    expect(error.cause).toBeUndefined();
  });
});

describe('getApiErrorMessage (ROC-27)', () => {
  it('ROC-27: 업무 오류(4xx)는 서버 문구를 그대로 쓴다', () => {
    const error = new ApiError({
      status: 403,
      code: 'ACCOUNT_SUSPENDED',
      message: '정지된 계정이에요.',
    });

    expect(getApiErrorMessage(error)).toBe('정지된 계정이에요.');
  });

  it.each([
    new ApiError({ status: null, code: CLIENT_ERROR_CODES.network, message: 'Network Error' }),
    new ApiError({ status: 500, code: 'INTERNAL_ERROR', message: 'NullPointerException' }),
    new ApiError({ status: 502, code: CLIENT_ERROR_CODES.unexpectedResponse, message: '' }),
  ])('ROC-27: 연결 실패·서버 오류는 잠시 후 다시 시도 문구를 쓴다 (%#)', (error) => {
    expect(getApiErrorMessage(error)).toBe(RETRY_LATER_MESSAGE);
  });
});

describe('toApiError Retry-After (ROC-52)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('ROC-52: Retry-After 초 값을 retryAfterMs로 읽는다(헤더 이름 대소문자 무관)', () => {
    const body = { error: { code: 'TOO_MANY_REQUESTS', message: '잠시 후' } };

    expect(toApiError(responseError(429, body, { 'retry-after': '5' })).retryAfterMs).toBe(5000);
    expect(toApiError(responseError(503, body, { 'Retry-After': '0' })).retryAfterMs).toBe(0);
    expect(toApiError(responseError(429, '<html>', { 'Retry-After': '2' })).retryAfterMs).toBe(
      2000,
    );
  });

  it('ROC-52: Retry-After HTTP 날짜는 지금부터 남은 시간으로 읽는다', () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.parse('2026-10-30T03:00:00Z'));
    const body = { error: { code: 'TOO_MANY_REQUESTS', message: '잠시 후' } };

    const error = toApiError(
      responseError(429, body, { 'Retry-After': 'Fri, 30 Oct 2026 03:00:10 GMT' }),
    );

    expect(error.retryAfterMs).toBe(10_000);
  });

  it('ROC-52: Retry-After가 없거나 읽을 수 없으면 retryAfterMs가 없다', () => {
    const body = { error: { code: 'TOO_MANY_REQUESTS', message: '잠시 후' } };

    expect(toApiError(responseError(429, body)).retryAfterMs).toBeUndefined();
    expect(
      toApiError(responseError(429, body, { 'Retry-After': 'soon' })).retryAfterMs,
    ).toBeUndefined();
  });
});
