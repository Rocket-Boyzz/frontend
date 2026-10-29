import { toApiError } from '../api/apiError';
import { logout } from '../api/auth';
import { clearSession, getSession } from './session';

let pendingLogout: Promise<void> | null = null;

async function runLogout(): Promise<void> {
  const session = getSession();
  if (!session) return;

  try {
    // refreshToken 쿠키를 지우는 요청. 서버에 세션이 없어 실패해도 다시 시도하지 않는다.
    await logout();
  } catch (error) {
    // 쿠키가 남으면 다음 앱 시작 때 로그인 상태가 복원될 수 있다. 토큰이 섞이지 않도록 오류 코드만 남긴다.
    console.warn(
      '[auth] 로그아웃 요청이 실패해 이 브라우저의 로그인 상태만 지웁니다.',
      toApiError(error).code,
    );
  }

  // 이동은 가드가 이 이유(logout)를 보고 역할별 로그아웃 후 화면으로 한다(SignedOutRedirect).
  clearSession({ role: session.role, reason: 'logout' });
}

/**
 * 로그아웃(ROC-30). POST /auth/logout을 부르고, 성공·실패와 관계없이 세션을 비운다.
 * 버튼을 여러 번 눌러도 요청은 한 번만 보낸다.
 */
export function logOut(): Promise<void> {
  pendingLogout ??= runLogout().finally(() => {
    pendingLogout = null;
  });
  return pendingLogout;
}
