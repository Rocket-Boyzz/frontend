import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearSession,
  getAccessToken,
  sessionAuthSource,
  signIn,
  startConsumerSignup,
} from './session';
import { readSignupToken } from './signupToken';

const COMPANY = { id: 'c-1', name: '가온식품', maskedBizRegNo: '123-45-*****' };

afterEach(() => {
  clearSession();
  sessionStorage.clear();
});

describe('session (ROC-27)', () => {
  it('ROC-27: 처음에는 비로그인이고 accessToken이 없다', () => {
    expect(sessionAuthSource.getSnapshot()).toEqual({ status: 'anonymous' });
    expect(getAccessToken()).toBeNull();
  });

  it('ROC-27: signIn하면 구독자에게 알리고 역할별 authenticated 상태가 된다', () => {
    const listener = vi.fn();
    const unsubscribe = sessionAuthSource.subscribe(listener);

    signIn({ role: 'company', accessToken: 'access-1', company: COMPANY });

    expect(listener).toHaveBeenCalledTimes(1);
    expect(sessionAuthSource.getSnapshot()).toEqual({ status: 'authenticated', role: 'company' });
    expect(getAccessToken()).toBe('access-1');
    unsubscribe();
  });

  it('ROC-27: 소비자는 응답의 profileComplete를 상태에 담는다', () => {
    signIn({
      role: 'consumer',
      accessToken: 'access-2',
      profileComplete: true,
      consumer: { id: 'u-1', nickname: '장보기', ageGroup: '30대', gender: '여' },
    });

    expect(sessionAuthSource.getSnapshot()).toEqual({
      status: 'authenticated',
      role: 'consumer',
      profileComplete: true,
    });
  });

  it('ROC-27: 상태가 바뀌지 않으면 같은 스냅샷 객체를 돌려준다', () => {
    signIn({ role: 'operator', accessToken: 'a', operator: { id: 'o-1', loginId: 'admin' } });

    expect(sessionAuthSource.getSnapshot()).toBe(sessionAuthSource.getSnapshot());
  });

  it('ROC-27: 신규 소비자 가입을 시작하면 프로필 미완성 소비자가 되고 signupToken을 보관한다(accessToken 없음)', () => {
    startConsumerSignup('signup-token');

    expect(sessionAuthSource.getSnapshot()).toEqual({
      status: 'authenticated',
      role: 'consumer',
      profileComplete: false,
      isSignupPending: true,
    });
    expect(readSignupToken()).toBe('signup-token');
    expect(getAccessToken()).toBeNull();
  });

  it('ROC-27: clearSession은 비로그인으로 돌리고 signupToken도 지운다', () => {
    startConsumerSignup('signup-token');
    const listener = vi.fn();
    sessionAuthSource.subscribe(listener);

    clearSession();

    expect(listener).toHaveBeenCalledTimes(1);
    expect(sessionAuthSource.getSnapshot()).toEqual({ status: 'anonymous' });
    expect(readSignupToken()).toBeNull();
  });
});
