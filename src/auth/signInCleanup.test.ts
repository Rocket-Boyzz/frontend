import { beforeEach, describe, expect, it, vi } from 'vitest';

const COMPANY = { id: 'c-1', name: '가온식품', maskedBizRegNo: '123-45-*****' };
const COMPANY_SESSION = { role: 'company', accessToken: 'a', company: COMPANY } as const;

/** 세션 상태는 모듈 변수라, 복원 중(loading)에서 시작하도록 테스트마다 모듈을 새로 불러온다. */
async function loadModules() {
  vi.resetModules();
  const session = await import('./session');
  const cleanup = await import('./signInCleanup');
  return { ...session, ...cleanup };
}

beforeEach(() => {
  vi.restoreAllMocks();
});

describe('ROC-41 새로 로그인할 때 브라우저에 둔 업무 데이터 정리(사용자 결정 2026-11-03)', () => {
  it('새로 로그인(signIn)하면 같은 계정이어도 등록한 정리 함수를 부른다', async () => {
    const { signIn, clearSession, registerSignInCleanup } = await loadModules();
    const cleanup = vi.fn();
    registerSignInCleanup(cleanup);

    signIn(COMPANY_SESSION);
    clearSession();
    signIn(COMPANY_SESSION);

    expect(cleanup).toHaveBeenCalledTimes(2);
  });

  it('새로고침·앱 시작 때의 세션 복원은 새 로그인이 아니라 부르지 않는다', async () => {
    const { finishSessionRestore, getSession, registerSignInCleanup } = await loadModules();
    const cleanup = vi.fn();
    registerSignInCleanup(cleanup);

    finishSessionRestore(COMPANY_SESSION);

    expect(getSession()?.role).toBe('company');
    expect(cleanup).not.toHaveBeenCalled();
  });

  it('정리 함수가 실패해도 로그인은 이어진다', async () => {
    const { signIn, getSession, registerSignInCleanup } = await loadModules();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    registerSignInCleanup(() => {
      throw new Error('blocked');
    });

    expect(() => signIn(COMPANY_SESSION)).not.toThrow();
    expect(getSession()?.role).toBe('company');
  });
});
