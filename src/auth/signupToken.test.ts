import { afterEach, describe, expect, it } from 'vitest';
import {
  clearSignupToken,
  readSignupToken,
  saveSignupToken,
  SIGNUP_TOKEN_STORAGE_KEY,
  SIGNUP_TOKEN_TTL_MS,
} from './signupToken';

const NOW = 1_800_000_000_000;

afterEach(() => {
  sessionStorage.clear();
});

describe('signupToken (ROC-27)', () => {
  it('ROC-27: 저장한 signupToken을 10분 안에는 읽을 수 있다', () => {
    saveSignupToken('signup-token', NOW);

    expect(readSignupToken(NOW + SIGNUP_TOKEN_TTL_MS - 1)).toBe('signup-token');
  });

  it('ROC-27: 10분이 지나면 null이고 저장값을 지운다', () => {
    saveSignupToken('signup-token', NOW);

    expect(readSignupToken(NOW + SIGNUP_TOKEN_TTL_MS)).toBeNull();
    expect(sessionStorage.getItem(SIGNUP_TOKEN_STORAGE_KEY)).toBeNull();
  });

  it('ROC-27: 형식이 깨진 저장값은 null로 보고 지운다', () => {
    sessionStorage.setItem(SIGNUP_TOKEN_STORAGE_KEY, '{oops');

    expect(readSignupToken(NOW)).toBeNull();
    expect(sessionStorage.getItem(SIGNUP_TOKEN_STORAGE_KEY)).toBeNull();
  });

  it('ROC-27: clearSignupToken은 저장값을 지운다', () => {
    saveSignupToken('signup-token', NOW);
    clearSignupToken();

    expect(readSignupToken(NOW)).toBeNull();
  });
});
