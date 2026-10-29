import { Navigate, Outlet } from 'react-router';
import { useAuth } from '../auth/useAuth';
import { ROLE_HOME_PATH } from './rolePaths';

/**
 * 비회원 전용 화면(소개·로그인·가입).
 * 로그인한 사용자는 역할 기본 화면으로 보낸다. 프로필 미완성 소비자는 /home의 가드가 다시 /join으로 보낸다.
 * 랜딩은 자체 상단(로고·메뉴)을, 인증 화면은 분할 레이아웃(AuthShell)을 그리므로 공통 헤더 레이아웃을 씌우지 않는다.
 */
export function GuestOnlyGuard() {
  const auth = useAuth();

  if (auth.status === 'loading') return null;
  if (auth.status === 'authenticated') return <Navigate to={ROLE_HOME_PATH[auth.role]} replace />;

  return <Outlet />;
}
