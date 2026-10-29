import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '../auth/useAuth';
import { resolvePostLoginPath } from './postLoginPath';

/**
 * 비회원 전용 화면(소개·로그인·가입).
 * 로그인한 사용자는 보호 화면에서 로그인으로 왔으면 그 화면(`from`)으로, 아니면 역할 기본 화면으로 보낸다.
 * 로그인 폼은 성공하면 세션만 바꾸고, 이동은 이 가드가 한다(ROC-27). 프로필 미완성 소비자는 /home의 가드가 다시 /join으로 보낸다.
 * 랜딩은 자체 상단(로고·메뉴)을, 인증 화면은 분할 레이아웃(AuthShell)을 그리므로 공통 헤더 레이아웃을 씌우지 않는다.
 */
export function GuestOnlyGuard() {
  const auth = useAuth();
  const location = useLocation();

  if (auth.status === 'loading') return null;
  if (auth.status === 'authenticated') {
    return <Navigate to={resolvePostLoginPath(auth.role, location.state)} replace />;
  }

  return <Outlet />;
}
