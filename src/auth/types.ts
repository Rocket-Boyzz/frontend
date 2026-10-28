export type Role = 'consumer' | 'company' | 'operator';

/**
 * 화면과 접근 가드가 보는 인증 상태.
 * 토큰 저장·갱신 방식은 아직 정하지 않았으므로(ADR-008) 여기에는 토큰을 두지 않는다.
 */
export type AuthState =
  | { status: 'loading' }
  | { status: 'anonymous' }
  | { status: 'authenticated'; role: 'consumer'; profileComplete: boolean }
  | { status: 'authenticated'; role: 'company' | 'operator' };

/**
 * 인증 상태를 공급하는 외부 저장소. `useSyncExternalStore`로 읽는다.
 * `getSnapshot`은 상태가 바뀌지 않았으면 같은 객체를 돌려줘야 한다.
 */
export interface AuthSource {
  getSnapshot(): AuthState;
  subscribe(listener: () => void): () => void;
}

export type AuthenticatedState = Extract<AuthState, { status: 'authenticated' }>;
