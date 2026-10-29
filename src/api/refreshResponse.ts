import { unexpectedResponseError } from './apiError';

/** 토큰 갱신(`POST /auth/refresh`) 경로. 응답 인터셉터와 새로고침 복원이 함께 쓴다. */
export const AUTH_REFRESH_PATH = '/auth/refresh';
/** 로그아웃(`POST /auth/logout`) 경로. */
export const AUTH_LOGOUT_PATH = '/auth/logout';

/** 토큰 갱신 응답. refreshToken은 다시 발급하지 않고 HttpOnly 쿠키 그대로 둔다. */
export interface RefreshTokenResponse {
  accessToken: string;
  tokenType: 'Bearer';
}

/** 갱신 응답 본문을 확인한다. accessToken이 없으면 UNEXPECTED_RESPONSE. */
export function parseRefreshResponse(data: unknown, status: number): RefreshTokenResponse {
  if (typeof data !== 'object' || data === null) throw unexpectedResponseError(status);
  const { accessToken } = data as Record<string, unknown>;
  if (typeof accessToken !== 'string' || accessToken.length === 0) {
    throw unexpectedResponseError(status);
  }
  return { accessToken, tokenType: 'Bearer' };
}
