import { describe, expect, it } from 'vitest';
import { ApiError, CLIENT_ERROR_CODES } from './apiError';
import { MAX_QUERY_RETRIES, shouldRetryQuery } from './queryRetry';

function apiError(status: number | null, code: string) {
  return new ApiError({ status, code, message: '' });
}

describe('조회 재시도 정책 (ROC-32)', () => {
  it.each([
    [400, 'INVALID_INPUT'],
    [401, 'UNAUTHORIZED'],
    [403, 'FORBIDDEN'],
    [404, 'PRODUCT_NOT_FOUND'],
    [409, 'CONFLICT'],
    [429, 'TOO_MANY_REQUESTS'],
  ])('ROC-32: 4xx(%i %s)는 다시 시도하지 않는다', (status, code) => {
    expect(shouldRetryQuery(0, apiError(status, code))).toBe(false);
  });

  it.each([
    ['연결 실패', apiError(null, CLIENT_ERROR_CODES.network)],
    ['500', apiError(500, CLIENT_ERROR_CODES.unexpectedResponse)],
    ['503', apiError(503, 'AI_UNAVAILABLE')],
  ])('ROC-32: %s는 정해진 횟수까지만 다시 시도한다', (_, error) => {
    for (let failureCount = 0; failureCount < MAX_QUERY_RETRIES; failureCount += 1) {
      expect(shouldRetryQuery(failureCount, error)).toBe(true);
    }
    expect(shouldRetryQuery(MAX_QUERY_RETRIES, error)).toBe(false);
  });

  it('ROC-32: 시간 초과는 다시 시도하지 않는다(요청마다 10초라 다시 보내면 30초 넘게 기다리게 된다)', () => {
    const timeout = new ApiError({
      status: null,
      code: CLIENT_ERROR_CODES.network,
      message: '',
      isTimeout: true,
    });

    expect(shouldRetryQuery(0, timeout)).toBe(false);
  });

  it('ROC-32: 성공 응답의 형식 오류(2xx UNEXPECTED_RESPONSE)·알 수 없는 오류는 다시 시도하지 않는다', () => {
    expect(shouldRetryQuery(0, apiError(200, CLIENT_ERROR_CODES.unexpectedResponse))).toBe(false);
    expect(shouldRetryQuery(0, new Error('boom'))).toBe(false);
  });
});
