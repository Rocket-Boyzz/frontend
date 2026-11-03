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

  it('만료(expired)·이유 없는 정리에서는 부르지 않는다(만료 처리는 사용자 확인 중)', () => {
    const cleanup = vi.fn();
    unregister = registerSignOutCleanup(cleanup);

    clearSession({ role: 'company', reason: 'expired' });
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
