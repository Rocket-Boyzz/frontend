import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { discardConsumerSignup, dismissSignOut } from '../auth/session';
import { useAuth } from '../auth/useAuth';
import { ROUTES } from './paths';
import { resolvePostLoginPath } from './postLoginPath';

/** 여기에 들어오면 신규 소비자 가입 진행을 그만둔 것으로 보고 signupToken을 지운다(ROC-27). */
const SIGNUP_EXIT_PATHS: ReadonlySet<string> = new Set([
  ROUTES.landing.path,
  ROUTES.consumerLogin.path,
]);

/**
 * 비회원 전용 화면(소개·로그인·가입).
 * 로그인한 사용자는 보호 화면에서 로그인으로 왔으면 그 화면(`from`)으로, 아니면 역할 기본 화면으로 보낸다.
 * 로그인 폼은 성공하면 세션만 바꾸고, 이동은 이 가드가 한다(ROC-27). 프로필 미완성 소비자는 /home의 가드가 다시 /join으로 보낸다.
 * 계정이 아직 없는 가입 진행 중 소비자(isSignupPending)는 비로그인처럼 들여보낸다. 그래야 /join에서 빠져나올 수 있다.
 * 랜딩은 자체 상단(로고·메뉴)을, 인증 화면은 분할 레이아웃(AuthShell)을 그리므로 공통 헤더 레이아웃을 씌우지 않는다.
 */
export function GuestOnlyGuard() {
  const auth = useAuth();
  const location = useLocation();

  const isSignupPending =
    auth.status === 'authenticated' && auth.role === 'consumer' && auth.isSignupPending === true;
  // 가입 진행 중이거나, 새로고침으로 세션은 사라졌는데 signupToken만 남은 경우를 함께 정리한다.
  const shouldDiscardSignup =
    (auth.status === 'anonymous' || isSignupPending) && SIGNUP_EXIT_PATHS.has(location.pathname);

  useEffect(() => {
    if (shouldDiscardSignup) discardConsumerSignup();
  }, [shouldDiscardSignup]);

  // 로그아웃·만료 뒤 보호 화면의 가드가 이곳(랜딩·로그인)으로 보냈다. 이유는 이미 썼으므로 지운다(ROC-30).
  // 남겨 두면 나중에 보호 화면에 들어갈 때 로그인 대신 다시 로그아웃 후 화면으로 보낸다. 문구는 라우터 상태로 넘어왔다.
  const hasSignOut = auth.status === 'anonymous' && auth.signOut !== undefined;
  useEffect(() => {
    if (hasSignOut) dismissSignOut();
  }, [hasSignOut]);

  if (auth.status === 'loading') return null;
  if (auth.status === 'authenticated' && !isSignupPending) {
    return <Navigate to={resolvePostLoginPath(auth.role, location.state)} replace />;
  }

  return <Outlet />;
}
