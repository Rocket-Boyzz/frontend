import type { SignOutInfo } from './types';

/**
 * 이 이유로 로그인이 끝나면 브라우저에 둔 업무 데이터(1차 분석 결과·임시 저장 등)를 지운다.
 * 사용자 결정(2026-11-03, ROC-41): 로그아웃과 세션 만료 모두 지운다.
 * 같은 브라우저에서 다음에 로그인한 계정이 앞 계정의 결과·입력을 보지 않게 하기 위해서다.
 */
export const BROWSER_DATA_CLEAR_REASONS: ReadonlySet<SignOutInfo['reason']> = new Set([
  'logout',
  'expired',
]);

const cleanups = new Set<() => void>();

/**
 * 로그아웃 때 부를 정리 함수를 등록하고 해제 함수를 돌려준다.
 * 세션 저장소(src/auth)가 화면 모듈의 저장 키를 알지 않도록, 화면 쪽 정리 함수는 앱 시작(main.tsx)에서 등록한다.
 */
export function registerSignOutCleanup(cleanup: () => void): () => void {
  cleanups.add(cleanup);
  return () => {
    cleanups.delete(cleanup);
  };
}

/** clearSession이 부른다. 정리 하나가 실패해도 나머지 정리와 로그아웃은 이어 간다. */
export function runSignOutCleanups(signOut: SignOutInfo | undefined): void {
  if (!signOut || !BROWSER_DATA_CLEAR_REASONS.has(signOut.reason)) return;
  cleanups.forEach((cleanup) => {
    try {
      cleanup();
    } catch (error) {
      console.warn('[auth] 로그아웃 때 브라우저 데이터를 지우지 못했습니다.', error);
    }
  });
}
