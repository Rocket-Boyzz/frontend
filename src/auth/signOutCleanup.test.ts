import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearSession, signIn } from './session';
import { registerSignOutCleanup } from './signOutCleanup';

const COMPANY = { id: 'c-1', name: '가온식품', maskedBizRegNo: '123-45-*****' };

let unregister: (() => void) | undefined;

afterEach(() => {
  unregister?.();
  unregister = undefined;
  clearSession();
  vi.restoreAllMocks();
});

describe('ROC-41 로그아웃 시 브라우저에 둔 업무 데이터 정리', () => {
  it('로그아웃(logout)으로 세션을 비우면 등록한 정리 함수를 부른다', () => {
    const cleanup = vi.fn();
    unregister = registerSignOutCleanup(cleanup);
    signIn({ role: 'company', accessToken: 'a', company: COMPANY });

    clearSession({ role: 'company', reason: 'logout' });

    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  it('세션 만료(expired)로 비워져도 부른다(사용자 결정 2026-11-03)', () => {
    const cleanup = vi.fn();
    unregister = registerSignOutCleanup(cleanup);
    signIn({ role: 'company', accessToken: 'a', company: COMPANY });

    clearSession({ role: 'company', reason: 'expired' });

    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  it('이유 없이 비우는 정리(초기화 등)에서는 부르지 않는다', () => {
    const cleanup = vi.fn();
    unregister = registerSignOutCleanup(cleanup);

    clearSession();

    expect(cleanup).not.toHaveBeenCalled();
  });

  it('정리 함수 하나가 실패해도 다른 정리와 로그아웃은 이어진다', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const failing = vi.fn(() => {
      throw new Error('blocked');
    });
    const cleanup = vi.fn();
    const unregisterFailing = registerSignOutCleanup(failing);
    unregister = registerSignOutCleanup(cleanup);

    expect(() => clearSession({ role: 'company', reason: 'logout' })).not.toThrow();
    expect(cleanup).toHaveBeenCalled();
    unregisterFailing();
  });

  it('등록을 해제하면 더 부르지 않는다', () => {
    const cleanup = vi.fn();
    registerSignOutCleanup(cleanup)();

    clearSession({ role: 'company', reason: 'logout' });

    expect(cleanup).not.toHaveBeenCalled();
  });
});
