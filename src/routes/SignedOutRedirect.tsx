import { Navigate, useLocation } from 'react-router';
import type { Role, SignOutInfo } from '../auth/types';
import {
  type LoggedOutState,
  type LoginRedirectState,
  ROLE_LOGIN_PATH,
  ROLE_LOGOUT_PATH,
} from './rolePaths';

interface SignedOutRedirectProps {
  /** 로그인 상태가 끝난 이유. 없으면 처음부터 비로그인이었다. */
  signOut?: SignOutInfo;
  /** 이 화면 묶음의 주인 역할. 로그인이 필요할 때 이 역할의 로그인으로 보낸다. */
  loginRole: Role;
}

/**
 * 보호 화면에 비로그인 상태로 있을 때 보낼 곳(ROC-27·30).
 * - 로그아웃 버튼을 눌렀으면: 보던 화면과 관계없이 로그아웃한 역할의 로그아웃 후 화면(ROLE_LOGOUT_PATH).
 *   "로그아웃했어요" Toast 표시(loggedOut)를 넘긴다. 랜딩(SCR-001 201:3795)·운영자 로그인(SCR-024 201:661)이 띄운다.
 * - 그 밖(처음부터 비로그인, 토큰 만료): 화면 주인 역할의 로그인. 돌아올 위치(from)를 넘기고,
 *   같은 역할 계정이 정지·탈퇴로 만료됐으면 서버 문구도 넘긴다.
 *
 * 로그아웃 후 이동을 버튼 처리에서 navigate로 하지 않는 이유: 세션을 비우면 가드가 바로(동기로) 다시 그려지는데,
 * 라우터 이동은 transition이라 늦게 반영된다. 그 사이 가드가 옛 주소 기준으로 로그인으로 보내 버리므로 이동은 가드가 맡는다.
 */
export function SignedOutRedirect({ signOut, loginRole }: SignedOutRedirectProps) {
  const location = useLocation();

  if (signOut?.reason === 'logout') {
    const state: LoggedOutState = { loggedOut: true };
    return <Navigate to={ROLE_LOGOUT_PATH[signOut.role]} replace state={state} />;
  }

  const state: LoginRedirectState = { from: location };
  if (signOut?.message && signOut.role === loginRole) state.signOutMessage = signOut.message;
  return <Navigate to={ROLE_LOGIN_PATH[loginRole]} replace state={state} />;
}
