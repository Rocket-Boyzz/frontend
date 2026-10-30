import type { Role } from '../auth/types';

function base64Url(value: string): string {
  return btoa(value).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

interface AccessTokenOptions {
  role: Role;
  sub?: string;
}

/** 테스트용 accessToken(JWT 모양). 서명은 확인하지 않으므로 아무 값이나 둔다. */
export function makeAccessToken({ role, sub = 'account-1' }: AccessTokenOptions): string {
  const header = base64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64Url(
    JSON.stringify({ sub, typ: 'access', role, iat: 1_792_998_200, exp: 1_793_000_000 }),
  );
  return `${header}.${payload}.test-signature`;
}
