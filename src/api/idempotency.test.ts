import { describe, expect, it } from 'vitest';
import { ApiError, CLIENT_ERROR_CODES } from './apiError';
import { createIdempotencyKey, IDEMPOTENCY_KEY_HEADER, isResponseLost } from './idempotency';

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
    expect(isResponseLost(network)).toBe(true);
    expect(isResponseLost(timeout)).toBe(true);
    for (const status of [502, 503, 504]) {
      expect(isResponseLost(new ApiError({ status, code: 'X', message: '' }))).toBe(true);
    }
  });

  it('ROC-49: 업무 오류와 500은 결과를 안다(서버가 롤백)', () => {
    for (const status of [400, 403, 404, 409, 422, 429, 500]) {
      expect(isResponseLost(new ApiError({ status, code: 'X', message: '' }))).toBe(false);
    }
  });
});
