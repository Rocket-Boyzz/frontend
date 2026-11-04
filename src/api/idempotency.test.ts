import { describe, expect, it } from 'vitest';
import { ApiError, CLIENT_ERROR_CODES } from './apiError';
import { createIdempotencyKey, IDEMPOTENCY_KEY_HEADER, isResultUnknown } from './idempotency';

describe('Idempotency-Key 공용 규칙 (ROC-49)', () => {
  it('ROC-49: 헤더 이름은 Idempotency-Key다', () => {
    expect(IDEMPOTENCY_KEY_HEADER).toBe('Idempotency-Key');
  });

  it('ROC-49: 키는 `접두어-uuid` ASCII이고 매번 다르다(서버 상한 255자 이내)', () => {
    const a = createIdempotencyKey('submit');
    const b = createIdempotencyKey('submit');
    expect(a).toMatch(/^submit-[0-9a-f-]{36}$/);
    expect(a).not.toBe(b);
    expect(a.length).toBeLessThanOrEqual(255);
  });

  it('ROC-49: 응답을 못 받았거나 게이트웨이 오류면 결과를 모른다', () => {
    const network = new ApiError({ status: null, code: CLIENT_ERROR_CODES.network, message: '' });
    const timeout = new ApiError({
      status: null,
      code: CLIENT_ERROR_CODES.network,
      message: '',
      isTimeout: true,
    });
    expect(isResultUnknown(network)).toBe(true);
    expect(isResultUnknown(timeout)).toBe(true);
    for (const status of [502, 503, 504]) {
      expect(isResultUnknown(new ApiError({ status, code: 'X', message: '' }))).toBe(true);
    }
  });

  it('ROC-49: 500 등 5xx도 서버가 처리했는지 모르므로 결과를 모른다', () => {
    for (const status of [500, 501, 502, 503, 504]) {
      expect(isResultUnknown(new ApiError({ status, code: 'X', message: '' }))).toBe(true);
    }
  });

  it('ROC-49: 2xx인데 응답 본문 모양이 틀리면(UNEXPECTED_RESPONSE) 결과를 모른다', () => {
    const error = new ApiError({
      status: 201,
      code: CLIENT_ERROR_CODES.unexpectedResponse,
      message: '',
    });
    expect(isResultUnknown(error)).toBe(true);
  });

  it('ROC-49: 서버가 업무 오류(4xx)로 응답했으면 결과를 안다(롤백됨)', () => {
    for (const status of [400, 403, 404, 409, 422, 429]) {
      expect(isResultUnknown(new ApiError({ status, code: 'X', message: '' }))).toBe(false);
    }
    // 프록시가 4xx로 돌려준 형식 밖 응답도 서버가 처리하지 않은 것이다.
    const proxy4xx = new ApiError({
      status: 400,
      code: CLIENT_ERROR_CODES.unexpectedResponse,
      message: '',
    });
    expect(isResultUnknown(proxy4xx)).toBe(false);
  });
});
