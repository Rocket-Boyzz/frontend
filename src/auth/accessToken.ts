import type { Role } from './types';

/** accessToken payload에서 화면이 쓰는 값. */
export interface AccessTokenClaims {
  /** 계정 id(JWT `sub`). */
  accountId: string;
  role: Role;
  /** 만료 시각(epoch 초, JWT `exp`). */
  expiresAt: number;
}

const ROLES: ReadonlySet<string> = new Set<Role>(['consumer', 'company', 'operator']);
const ACCESS_TOKEN_TYPE = 'access';

function decodeBase64Url(segment: string): string | null {
  const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
  try {
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    // base64·UTF-8로 읽을 수 없는 값. 호출한 쪽이 잘못된 토큰으로 처리한다.
    return null;
  }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    // JSON이 아닌 payload. 호출한 쪽이 잘못된 토큰으로 처리한다.
    return null;
  }
}

/**
 * accessToken(JWT)의 payload를 읽는다. 서명은 확인하지 않는다.
 * 새로고침 복원에서 역할·계정 id를 알아내는 데만 쓰고, 권한 판단은 서버가 토큰을 검증해서 한다(ROC-30).
 * 형식이 잘못되었거나 필요한 값이 없으면 null.
 */
export function decodeAccessToken(token: string): AccessTokenClaims | null {
  const segments = token.split('.');
  if (segments.length !== 3) return null;

  const json = decodeBase64Url(segments[1]);
  if (json === null) return null;

  const payload = parseJson(json);
  if (typeof payload !== 'object' || payload === null) return null;

  const { sub, typ, role, exp } = payload as Record<string, unknown>;
  if (typeof sub !== 'string' || sub.length === 0) return null;
  if (typ !== ACCESS_TOKEN_TYPE) return null;
  if (typeof role !== 'string' || !ROLES.has(role)) return null;
  if (typeof exp !== 'number') return null;

  return { accountId: sub, role: role as Role, expiresAt: exp };
}
