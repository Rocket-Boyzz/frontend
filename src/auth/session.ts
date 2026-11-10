import type { CompanySummary, ConsumerSummary, OperatorSummary } from '../api/auth';
import { clearLoginProvider } from './loginMethod';
import { runSignInCleanups } from './signInCleanup';
import { runSignOutCleanups } from './signOutCleanup';
import { clearSignupToken, readSignupToken, saveSignupToken } from './signupToken';
import type { AuthSource, AuthState, SignOutInfo } from './types';

/**
 * 새로고침 복원으로 들어온 기업·운영자 요약. 기업·운영자용 내 정보 API가 없어 accessToken의 계정 id만 있다(ROC-30).
 * 로그인·가입 응답으로 들어오면 요약 전체가 있다.
 */
export type RestorableSummary<T extends { id: string }> = Pick<T, 'id'> & Partial<T>;

/**
 * 로그인한 계정의 세션. accessToken은 메모리(이 모듈 변수)에만 둔다.
 * 새로고침하면 사라지고, 앱 시작 때 refreshToken 쿠키로 다시 받는다(restoreSession, ROC-30).
 */
export type AuthSession =
  | { role: 'consumer'; accessToken: string; profileComplete: boolean; consumer: ConsumerSummary }
  | { role: 'company'; accessToken: string; company: RestorableSummary<CompanySummary> }
  | { role: 'operator'; accessToken: string; operator: RestorableSummary<OperatorSummary> };

/**
 * loading: 앱 시작 후 로그인 상태를 복원하는 중(ROC-30)
 * anonymous: 비로그인. 방금 로그아웃·만료됐으면 signOut에 이유가 있다.
 * consumerSignup: 소셜 인증은 마쳤지만 계정이 아직 없는 신규 소비자. accessToken 없이 signupToken만 있다.
 * signedIn: 로그인함
 */
type SessionState =
  | { kind: 'loading' }
  | { kind: 'anonymous'; signOut?: SignOutInfo }
  | { kind: 'consumerSignup' }
  | { kind: 'signedIn'; session: AuthSession };

const LOADING_STATE: AuthState = { status: 'loading' };
const ANONYMOUS_STATE: AuthState = { status: 'anonymous' };

let current: SessionState = { kind: 'loading' };
// useSyncExternalStore는 상태가 같으면 같은 객체를 받아야 하므로, 상태를 바꿀 때만 새로 만든다.
let snapshot: AuthState = LOADING_STATE;
const listeners = new Set<() => void>();

function toAuthState(state: SessionState): AuthState {
  switch (state.kind) {
    case 'loading':
      return LOADING_STATE;
    case 'anonymous':
      return state.signOut ? { status: 'anonymous', signOut: state.signOut } : ANONYMOUS_STATE;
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

/** 로그인한 상태로 바꾼다. 이미 있던 가입 진행 상태(signupToken)는 지운다. 새 로그인·세션 복원이 함께 쓴다. */
function enterSignedIn(session: AuthSession): void {
  clearSignupToken();
  setState({ kind: 'signedIn', session });
}

/**
 * 새 로그인·가입 성공(로그인 화면, 소셜 콜백, 기업 가입, 소비자 가입 완료).
 * 브라우저에 둔 업무 데이터를 지운다(ROC-41, signInCleanup). 세션 복원은 finishSessionRestore로 와서 지우지 않는다.
 */
export function signIn(session: AuthSession): void {
  runSignInCleanups();
  enterSignedIn(session);
}

/** 신규 소비자. signupToken을 보관하고 추가 정보 입력으로 갈 수 있는 상태로 바꾼다. */
export function startConsumerSignup(signupToken: string): void {
  saveSignupToken(signupToken);
  setState({ kind: 'consumerSignup' });
}

/**
 * 가입 진행을 그만둔다. signupToken을 지우고, 가입 진행 상태였으면 비로그인으로 되돌린다.
 * 로그인한 계정의 세션은 건드리지 않는다. 랜딩·소비자 로그인에 들어왔을 때 GuestOnlyGuard가 부른다.
 * 가입이 진행 중이었으면(가입 진행 상태이거나 signupToken이 남아 있으면) 콜백에서 기억해 둔 로그인 방식도 지운다(ROC-39).
 * 가입을 끝까지 마친 로그인(signIn)에서는 지우지 않는다.
 */
export function discardConsumerSignup(): void {
  const wasSigningUp = current.kind === 'consumerSignup' || readSignupToken() !== null;
  if (wasSigningUp) clearLoginProvider();
  clearSignupToken();
  if (current.kind === 'consumerSignup') setState({ kind: 'anonymous' });
}

/**
 * 비로그인으로 되돌린다. 로그아웃·토큰 만료(ROC-30)에서 쓴다.
 * signOut을 넘기면 가드가 그 이유에 맞는 화면으로 보낸다(로그아웃 후 화면, 만료 문구가 있는 로그인).
 */
export function clearSession(signOut?: SignOutInfo): void {
  clearSignupToken();
  // 로그아웃·만료면 브라우저에 둔 업무 데이터를 지운다(ROC-41, 이유 목록은 signOutCleanup).
  runSignOutCleanups(signOut);
  setState(signOut ? { kind: 'anonymous', signOut } : { kind: 'anonymous' });
}

/** 로그아웃·만료 이유를 지운다. 가드가 이유에 맞는 화면으로 보낸 뒤, 비회원 화면이 부른다. */
export function dismissSignOut(): void {
  if (current.kind === 'anonymous' && current.signOut) setState({ kind: 'anonymous' });
}

/**
 * 새로고침 복원 결과를 반영한다(ROC-30). 아직 복원 중(loading)일 때만 바꾼다.
 * 복원을 기다리는 동안 소셜 로그인 콜백·기업 가입처럼 가드 밖 화면이 먼저 로그인했으면 그 상태를 지키기 위해서다.
 * 실패해도 signupToken은 지우지 않는다. 남은 signupToken 정리는 GuestOnlyGuard가 한다(ROC-27).
 */
export function finishSessionRestore(session: AuthSession | null): void {
  if (current.kind !== 'loading') return;
  if (session) {
    // 새로고침·앱 시작의 복원은 새 로그인이 아니라 브라우저 데이터를 지우지 않는다(지우면 새로고침마다 1차 결과가 사라진다).
    enterSignedIn(session);
    return;
  }
  setState({ kind: 'anonymous' });
}

/**
 * 토큰 갱신으로 받은 accessToken으로 바꾼다(ROC-30). 화면이 보는 인증 상태는 같으므로 구독자에게 알리지 않는다.
 * 그 사이 로그아웃했으면 아무것도 하지 않는다.
 */
export function replaceAccessToken(accessToken: string): void {
  if (current.kind !== 'signedIn') return;
  current = { kind: 'signedIn', session: { ...current.session, accessToken } };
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
