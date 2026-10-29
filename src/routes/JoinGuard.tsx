import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '../auth/useAuth';
import { AccessDeniedView } from './AccessDeniedView';
import { ROUTES } from './paths';
import { ROLE_LOGIN_PATH, type LoginRedirectState } from './rolePaths';

/**
 * 가입 중 추가 정보 입력(/join). 프로필이 미완성인 소비자만 본다.
 * 화면(SCR-004 v2)이 인증 화면과 같은 분할 레이아웃(AuthShell)을 직접 그리므로 공통 헤더 레이아웃을 씌우지 않는다.
 */
export function JoinGuard() {
  const auth = useAuth();
  const location = useLocation();

  if (auth.status === 'loading') return null;

  if (auth.status === 'anonymous') {
    const state: LoginRedirectState = { from: location };
    return <Navigate to={ROLE_LOGIN_PATH.consumer} replace state={state} />;
  }

  if (auth.role !== 'consumer') return <AccessDeniedView group="consumerJoin" auth={auth} />;

  if (auth.profileComplete) return <Navigate to={ROUTES.consumerHome.path} replace />;

  return <Outlet />;
}
