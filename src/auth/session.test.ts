import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearSession,
  dismissSignOut,
  finishSessionRestore,
  getAccessToken,
  getSession,
  replaceAccessToken,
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
  it('ROC-30: 처음에는 복원 중(loading)이고 accessToken이 없다', () => {
    expect(sessionAuthSource.getSnapshot()).toEqual({ status: 'loading' });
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

describe('session (ROC-30)', () => {
  it('ROC-30: clearSession에 이유를 넘기면 비로그인 상태에 함께 담는다', () => {
    signIn({ role: 'company', accessToken: 'a', company: COMPANY });

    clearSession({ role: 'company', reason: 'expired', message: '정지된 계정이에요.' });

    expect(sessionAuthSource.getSnapshot()).toEqual({
      status: 'anonymous',
      signOut: { role: 'company', reason: 'expired', message: '정지된 계정이에요.' },
    });
    expect(getAccessToken()).toBeNull();
  });

  it('ROC-30: dismissSignOut은 이유만 지우고, 이유가 없으면 알리지 않는다', () => {
    clearSession({ role: 'operator', reason: 'logout' });
    const listener = vi.fn();
    sessionAuthSource.subscribe(listener);

    dismissSignOut();
    dismissSignOut();

    expect(sessionAuthSource.getSnapshot()).toEqual({ status: 'anonymous' });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('ROC-30: replaceAccessToken은 토큰만 바꾸고 화면 상태는 그대로 둔다(알리지 않음)', () => {
    signIn({ role: 'company', accessToken: 'old', company: COMPANY });
    const before = sessionAuthSource.getSnapshot();
    const listener = vi.fn();
    sessionAuthSource.subscribe(listener);

    replaceAccessToken('new');

    expect(getAccessToken()).toBe('new');
    expect(getSession()).toMatchObject({ role: 'company', company: COMPANY });
    expect(sessionAuthSource.getSnapshot()).toBe(before);
    expect(listener).not.toHaveBeenCalled();
  });

  it('ROC-30: 로그아웃한 뒤에는 replaceAccessToken이 다시 로그인시키지 않는다', () => {
    replaceAccessToken('new');

    expect(getAccessToken()).toBeNull();
  });

  it('ROC-30: 복원 중이 아니면 finishSessionRestore는 상태를 바꾸지 않는다', () => {
    signIn({ role: 'company', accessToken: 'a', company: COMPANY });

    finishSessionRestore(null);

    expect(sessionAuthSource.getSnapshot()).toEqual({ status: 'authenticated', role: 'company' });
  });
});
