import type { AuthSource, AuthState } from '../auth/types';

/** 테스트에서 인증 상태를 바꿀 수 있는 공급자. 상태를 바꾸면 구독자에게 알린다. */
export function createMutableAuthSource(initialState: AuthState) {
  let state = initialState;
  const listeners = new Set<() => void>();

  const source: AuthSource = {
    getSnapshot: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };

  function setState(nextState: AuthState) {
    state = nextState;
    listeners.forEach((listener) => listener());
  }

  return { source, setState };
}
