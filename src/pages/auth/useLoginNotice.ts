import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { readSocialLoginError } from './socialLoginMessages';

/** 로그인 화면·랜딩이 라우터 상태로 받는 알림. 다른 화면이 navigate의 state로 넘긴다. */
export interface LoginNotice {
  /** 소셜 로그인 콜백 실패 문구(ROC-27, OAuthCallbackPage). */
  socialLoginError?: string;
  /** 토큰 갱신이 거절돼 로그아웃된 계정의 서버 문구(ROC-30, SignedOutRedirect). */
  signOutMessage?: string;
  /** 로그아웃하고 들어왔으면 true(ROC-30, SignedOutRedirect). 랜딩·운영자 로그인이 Toast를 띄운다. */
  isLoggedOut: boolean;
}

function readRecord(state: unknown): Record<string, unknown> | null {
  return typeof state === 'object' && state !== null ? (state as Record<string, unknown>) : null;
}

function readString(record: Record<string, unknown> | null, key: string): string | undefined {
  const value = record?.[key];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

export function readLoginNotice(state: unknown): LoginNotice {
  const record = readRecord(state);
  return {
    socialLoginError: readSocialLoginError(state),
    signOutMessage: readString(record, 'signOutMessage'),
    isLoggedOut: record?.loggedOut === true,
  };
}

function hasNotice({ socialLoginError, signOutMessage, isLoggedOut }: LoginNotice): boolean {
  return socialLoginError !== undefined || signOutMessage !== undefined || isLoggedOut;
}

/**
 * 로그인 화면·랜딩에 들어올 때 라우터 상태의 알림을 처음 한 번 읽어 화면 상태로 옮기고, history 상태에서는 지운다.
 * 남겨 두면 새로고침·뒤로 가기 때마다 지난 알림이 다시 보인다.
 * 로그인 후 원래 화면으로 돌아가는 데 쓰는 `from`은 남긴다.
 */
export function useLoginNotice(): LoginNotice {
  const location = useLocation();
  const navigate = useNavigate();
  const [notice] = useState(() => readLoginNotice(location.state));
  const hasNoticeInHistory = hasNotice(readLoginNotice(location.state));
  const from = readRecord(location.state)?.from;

  useEffect(() => {
    if (!hasNoticeInHistory) return;
    navigate(location.pathname, { replace: true, state: from === undefined ? null : { from } });
  }, [hasNoticeInHistory, from, location.pathname, navigate]);

  return notice;
}
