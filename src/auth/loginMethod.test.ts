import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearLoginProvider,
  LOGIN_PROVIDER_STORAGE_KEY,
  loginMethodLabel,
  readLoginProvider,
  registerLoginProviderCleanup,
  saveLoginProvider,
} from './loginMethod';
import { clearSession, discardConsumerSignup, signIn, startConsumerSignup } from './session';

const CONSUMER = { id: 'u-1', nickname: '장보는곰', ageGroup: '20대', gender: '여' };

let unregister: (() => void) | undefined;

afterEach(() => {
  // 저장소 예외를 흉내 낸 spy를 먼저 되돌린다(clearSession이 sessionStorage를 지우기 때문).
  vi.restoreAllMocks();
  unregister?.();
  unregister = undefined;
  clearSession();
  localStorage.clear();
});

describe('로그인 방식 기억(ROC-39, 사용자 결정: 백엔드 응답 없이 프론트가 로그인 때 기억)', () => {
  it('소셜 제공자 이름만 localStorage에 저장하고 읽는다', () => {
    saveLoginProvider('naver');

    expect(localStorage.getItem(LOGIN_PROVIDER_STORAGE_KEY)).toBe('naver');
    expect(readLoginProvider()).toBe('naver');
  });

  it('다시 로그인하면 마지막 제공자로 바뀐다', () => {
    saveLoginProvider('kakao');
    saveLoginProvider('google');

    expect(readLoginProvider()).toBe('google');
  });

  it('저장된 값이 없거나 알 수 없는 값이면 null이다', () => {
    expect(readLoginProvider()).toBeNull();

    localStorage.setItem(LOGIN_PROVIDER_STORAGE_KEY, 'facebook');
    expect(readLoginProvider()).toBeNull();
  });

  it('지우면 읽히지 않는다', () => {
    saveLoginProvider('kakao');

    clearLoginProvider();

    expect(readLoginProvider()).toBeNull();
    expect(localStorage.getItem(LOGIN_PROVIDER_STORAGE_KEY)).toBeNull();
  });

  it.each([
    ['kakao', '카카오 로그인'],
    ['naver', '네이버 로그인'],
    ['google', 'Google 로그인'],
  ] as const)('%s 표기는 "%s"이다(Figma Social Button 177:122)', (provider, label) => {
    expect(loginMethodLabel(provider)).toBe(label);
  });

  it('저장소를 쓸 수 없어도(사생활 보호 모드 등) 예외 없이 지나가고 null로 읽는다', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    expect(() => saveLoginProvider('kakao')).not.toThrow();
    expect(readLoginProvider()).toBeNull();
    expect(() => clearLoginProvider()).not.toThrow();
  });
});

describe('로그인 방식 정리(ROC-39): 세션이 끝나면 지운다', () => {
  it('로그아웃하면 지운다', () => {
    unregister = registerLoginProviderCleanup();
    saveLoginProvider('kakao');
    signIn({ role: 'consumer', accessToken: 'a', profileComplete: true, consumer: CONSUMER });

    clearSession({ role: 'consumer', reason: 'logout' });

    expect(readLoginProvider()).toBeNull();
  });

  it('세션이 만료돼도 지운다', () => {
    unregister = registerLoginProviderCleanup();
    saveLoginProvider('naver');
    signIn({ role: 'consumer', accessToken: 'a', profileComplete: true, consumer: CONSUMER });

    clearSession({ role: 'consumer', reason: 'expired' });

    expect(readLoginProvider()).toBeNull();
  });

  it('새로 로그인할 때는 지우지 않는다(콜백이 저장한 값이 가입 완료 로그인까지 이어져야 한다)', () => {
    unregister = registerLoginProviderCleanup();
    saveLoginProvider('google');

    signIn({ role: 'consumer', accessToken: 'a', profileComplete: true, consumer: CONSUMER });

    expect(readLoginProvider()).toBe('google');
  });

  it('신규 회원이 가입을 그만두면(discardConsumerSignup) 지운다', () => {
    unregister = registerLoginProviderCleanup();
    saveLoginProvider('kakao');
    startConsumerSignup('signup-1');

    discardConsumerSignup();

    expect(readLoginProvider()).toBeNull();
  });

  it('가입을 끝까지 마쳐 로그인(signIn)하면 지우지 않는다', () => {
    saveLoginProvider('kakao');
    startConsumerSignup('signup-1');

    signIn({ role: 'consumer', accessToken: 'a', profileComplete: true, consumer: CONSUMER });

    expect(readLoginProvider()).toBe('kakao');
  });

  it('등록을 해제하면 더 지우지 않는다', () => {
    const unregisterCleanup = registerLoginProviderCleanup();
    unregisterCleanup();
    saveLoginProvider('kakao');

    clearSession({ role: 'consumer', reason: 'logout' });

    expect(readLoginProvider()).toBe('kakao');
  });
});
