import { Navigate, Outlet, useLocation } from 'react-router';
import type { Role } from '../auth/types';
import { useAuth } from '../auth/useAuth';
import { RoleLayout } from '../layouts/RoleLayout';
import { AccessDeniedView } from './AccessDeniedView';
import { ROUTES } from './paths';
import { ROLE_LOGIN_PATH, type LoginRedirectState } from './rolePaths';
import { SCREEN_GROUP_OWNER, type ScreenGroup } from './screenGroups';

interface RoleGuardProps {
  /** 이 화면 묶음. 비로그인 시 묶음 주인 역할의 로그인으로 보내고, 접근 불가 문구를 고른다. */
  group: ScreenGroup;
  /** 볼 수 있는 역할. 운영자의 장보기 조회처럼 묶음 주인이 아닌 역할도 넣을 수 있다. */
  allowedRoles: readonly Role[];
}

/**
 * 로그인한 역할별 보호 화면. 아래 순서로 판단한다.
 * 0. 확인 중: 아무것도 그리지 않고 이동도 하지 않는다.
 * 1. 비로그인: 묶음 주인 역할의 로그인으로 보낸다(`from`에 원래 위치).
 * 2. 허용되지 않은 역할: 주소를 유지하고 SCR-034를 그린다.
 * 3. 허용된 소비자인데 프로필 미완성: 추가 정보 입력(/join)으로 보낸다.
 * 4. 그 밖: 보는 사람 레이아웃 안에 화면을 그린다.
 */
export function RoleGuard({ group, allowedRoles }: RoleGuardProps) {
  const auth = useAuth();
  const location = useLocation();

  if (auth.status === 'loading') return null;

  if (auth.status === 'anonymous') {
    const state: LoginRedirectState = { from: location };
    return <Navigate to={ROLE_LOGIN_PATH[SCREEN_GROUP_OWNER[group]]} replace state={state} />;
  }

  if (!allowedRoles.includes(auth.role)) return <AccessDeniedView group={group} auth={auth} />;

  if (auth.role === 'consumer' && !auth.profileComplete) {
    return <Navigate to={ROUTES.join.path} replace />;
  }

  return (
    <RoleLayout role={auth.role}>
      <Outlet />
    </RoleLayout>
  );
}
