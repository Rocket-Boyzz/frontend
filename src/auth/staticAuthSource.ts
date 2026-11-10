import type { AuthSource, AuthState } from './types';

function subscribeNoop(): () => void {
  return () => {};
}

/** 상태가 바뀌지 않는 공급자. 기본 공급자와 테스트에서 고정 상태를 넣을 때 쓴다. */
export function createStaticAuthSource(state: AuthState): AuthSource {
  return {
    getSnapshot: () => state,
    subscribe: subscribeNoop,
  };
}

/** 실제 로그인 연동 전 기본 공급자. 항상 비로그인 상태다. */
export const anonymousAuthSource = createStaticAuthSource({ status: 'anonymous' });
