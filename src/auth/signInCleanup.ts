/*
 * 새로 로그인할 때 브라우저에 둔 업무 데이터(1차 분석 결과·입력 보관 등)를 지운다.
 * 사용자 결정(2026-11-03, ROC-41): 같은 계정이어도 이어서 쓰지 않는다. 로그아웃 없이 창을 닫은 뒤
 * 다른 기업 계정이 로그인해도 앞 계정의 데이터가 보이지 않게 하기 위해서다.
 * 새로고침·앱 시작의 세션 복원(finishSessionRestore)은 새 로그인이 아니라 부르지 않는다.
 */

const cleanups = new Set<() => void>();

/**
 * 새 로그인 때 부를 정리 함수를 등록하고 해제 함수를 돌려준다.
 * 세션 저장소(src/auth)가 화면 모듈의 저장 키를 알지 않도록, 화면 쪽 정리 함수는 앱 시작(main.tsx)에서 등록한다.
 */
export function registerSignInCleanup(cleanup: () => void): () => void {
  cleanups.add(cleanup);
  return () => {
    cleanups.delete(cleanup);
  };
}

/** signIn이 부른다. 정리 하나가 실패해도 나머지 정리와 로그인은 이어 간다. */
export function runSignInCleanups(): void {
  cleanups.forEach((cleanup) => {
    try {
      cleanup();
    } catch (error) {
      console.warn('[auth] 로그인 때 브라우저 데이터를 지우지 못했습니다.', error);
    }
  });
}
