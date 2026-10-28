import { Navigate, Outlet, useLocation } from 'react-router';
import type { Role } from '../auth/types';
import { useAuth } from '../auth/useAuth';
import { RoleLayout } from '../layouts/RoleLayout';
import { AccessDeniedPage } from '../pages/AccessDeniedPage';
import { ROUTES } from './paths';
import { ROLE_LOGIN_PATH, type LoginRedirectState } from './rolePaths';

interface RoleGuardProps {
  /** 이 화면 묶음이 어느 역할의 화면인지. 비로그인 시 이 역할의 로그인으로 보낸다. */
  area: Role;
  /** 볼 수 있는 역할. 운영자의 장보기 조회처럼 area 밖의 역할도 넣을 수 있다. */
  allowedRoles: readonly Role[];
}

/**
 * 로그인한 역할별 보호 화면.
 * - 확인 중: 아무것도 그리지 않고 이동도 하지 않는다.
 * - 비로그인: area 역할의 로그인 화면으로 보낸다(`from`에 원래 위치).
 * - 허용되지 않은 역할: 주소를 유지하고 보는 사람 레이아웃 안에 SCR-034를 그린다.
 * - 프로필 미완성 소비자: 추가 정보 입력(/join)으로 보낸다.
 */
export function RoleGuard({ area, allowedRoles }: RoleGuardProps) {
  const auth = useAuth();
  const location = useLocation();

  if (auth.status === 'loading') return null;

  if (auth.status === 'anonymous') {
    const state: LoginRedirectState = { from: location };
    return <Navigate to={ROLE_LOGIN_PATH[area]} replace state={state} />;
  }

  if (!allowedRoles.includes(auth.role)) {
    return (
      <RoleLayout role={auth.role}>
        <AccessDeniedPage area={area} viewerRole={auth.role} />
      </RoleLayout>
    );
  }

  if (auth.role === 'consumer' && !auth.profileComplete) {
    return <Navigate to={ROUTES.join.path} replace />;
  }

  return (
    <RoleLayout role={auth.role}>
      <Outlet />
    </RoleLayout>
  );
}
