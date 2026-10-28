import { Navigate, useLocation } from 'react-router';
import { useAuth } from '../auth/useAuth';
import { PublicLayout } from '../layouts/PublicLayout';
import { RoleLayout } from '../layouts/RoleLayout';
import { AccessDeniedPage } from '../pages/AccessDeniedPage';
import { ROUTES } from './paths';
import { ROLE_LOGIN_PATH, type LoginRedirectState } from './rolePaths';

/**
 * 가입 중 추가 정보 입력(/join). 프로필이 미완성인 소비자만 본다.
 * 아직 가입 절차 중이라 소비자 메뉴가 없는 공개 레이아웃에 그린다.
 */
export function JoinGuard() {
  const auth = useAuth();
  const location = useLocation();

  if (auth.status === 'loading') return null;

  if (auth.status === 'anonymous') {
    const state: LoginRedirectState = { from: location };
    return <Navigate to={ROLE_LOGIN_PATH.consumer} replace state={state} />;
  }

  if (auth.role !== 'consumer') {
    return (
      <RoleLayout role={auth.role}>
        <AccessDeniedPage area="consumer" viewerRole={auth.role} />
      </RoleLayout>
    );
  }

  if (auth.profileComplete) return <Navigate to={ROUTES.consumerHome.path} replace />;

  return <PublicLayout />;
}
