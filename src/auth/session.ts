import type { CompanySummary, ConsumerSummary, OperatorSummary } from '../api/auth';
import { clearSignupToken, saveSignupToken } from './signupToken';
import type { AuthSource, AuthState } from './types';

/**
 * 로그인한 계정의 세션. accessToken은 새로고침하면 사라지도록 메모리(이 모듈 변수)에만 둔다.
 * 새로고침 복원·토큰 갱신·만료·로그아웃(ROC-30)은 이 모듈의 signIn·clearSession을 불러 상태를 바꾼다.
 */
export type AuthSession =
  | { role: 'consumer'; accessToken: string; profileComplete: boolean; consumer: ConsumerSummary }
  | { role: 'company'; accessToken: string; company: CompanySummary }
  | { role: 'operator'; accessToken: string; operator: OperatorSummary };

/**
 * anonymous: 비로그인
 * consumerSignup: 소셜 인증은 마쳤지만 계정이 아직 없는 신규 소비자. accessToken 없이 signupToken만 있다.
 * signedIn: 로그인함
 */
type SessionState =
  { kind: 'anonymous' } | { kind: 'consumerSignup' } | { kind: 'signedIn'; session: AuthSession };

const ANONYMOUS_STATE: AuthState = { status: 'anonymous' };

let current: SessionState = { kind: 'anonymous' };
// useSyncExternalStore는 상태가 같으면 같은 객체를 받아야 하므로, 상태를 바꿀 때만 새로 만든다.
let snapshot: AuthState = ANONYMOUS_STATE;
const listeners = new Set<() => void>();

function toAuthState(state: SessionState): AuthState {
  switch (state.kind) {
    case 'anonymous':
      return ANONYMOUS_STATE;
    case 'consumerSignup':
      // 추가 정보 입력(/join)의 JoinGuard가 프로필 미완성 소비자로 보고 들여보낸다.
      return {
        status: 'authenticated',
        role: 'consumer',
        profileComplete: false,
        isSignupPending: true,
      };
    case 'signedIn': {
      const { session } = state;
      if (session.role === 'consumer') {
        return {
          status: 'authenticated',
          role: 'consumer',
          profileComplete: session.profileComplete,
        };
      }
      return { status: 'authenticated', role: session.role };
    }
  }
}

function setState(next: SessionState) {
  current = next;
  snapshot = toAuthState(next);
  listeners.forEach((listener) => listener());
}

/** 로그인·가입 성공. 이미 있던 가입 진행 상태(signupToken)는 지운다. */
export function signIn(session: AuthSession): void {
  clearSignupToken();
  setState({ kind: 'signedIn', session });
}

/** 신규 소비자. signupToken을 보관하고 추가 정보 입력으로 갈 수 있는 상태로 바꾼다. */
export function startConsumerSignup(signupToken: string): void {
  saveSignupToken(signupToken);
  setState({ kind: 'consumerSignup' });
}

/**
 * 가입 진행을 그만둔다. signupToken을 지우고, 가입 진행 상태였으면 비로그인으로 되돌린다.
 * 로그인한 계정의 세션은 건드리지 않는다. 랜딩·소비자 로그인에 들어왔을 때 GuestOnlyGuard가 부른다.
 */
export function discardConsumerSignup(): void {
  clearSignupToken();
  if (current.kind === 'consumerSignup') setState({ kind: 'anonymous' });
}

/** 비로그인으로 되돌린다. 로그아웃·토큰 만료(ROC-30)에서 쓴다. */
export function clearSession(): void {
  clearSignupToken();
  setState({ kind: 'anonymous' });
}

export function getSession(): AuthSession | null {
  return current.kind === 'signedIn' ? current.session : null;
}

/** API 요청 헤더에 붙일 accessToken. 로그인하지 않았거나 가입 진행 중이면 null. */
export function getAccessToken(): string | null {
  return getSession()?.accessToken ?? null;
}

/** 실제 로그인 상태를 화면·가드에 공급한다(main.tsx가 AuthProvider에 넘긴다). */
export const sessionAuthSource: AuthSource = {
  getSnapshot: () => snapshot,
  subscribe(listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
