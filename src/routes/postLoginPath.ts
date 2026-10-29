import type { Role } from '../auth/types';
import { ROLE_HOME_PATH } from './rolePaths';

/**
 * 같은 사이트 안의 경로인지. `//다른사이트`·`/\다른사이트`처럼 브라우저가 외부 주소로 읽는 값은 막는다.
 * 문자열 비교만으로는 URL 해석기가 지우는 탭·줄바꿈(`/\t/다른사이트`)을 놓치므로, 실제로 해석한 출처도 비교한다.
 */
export function isSafeInternalPath(path: unknown): path is string {
  if (
    typeof path !== 'string' ||
    !path.startsWith('/') ||
    path.startsWith('//') ||
    path.startsWith('/\\')
  ) {
    return false;
  }

  const { origin } = window.location;
  try {
    return new URL(path, origin).origin === origin;
  } catch {
    // 해석할 수 없는 경로는 내부 경로로 보지 않는다.
    return false;
  }
}

function readString(record: object, key: string): string {
  const value = (record as Record<string, unknown>)[key];
  return typeof value === 'string' ? value : '';
}

/** 라우터 상태의 `from`(LoginRedirectState)을 주소 문자열로 읽는다. 없거나 형식이 다르면 null. */
export function readRedirectFromPath(state: unknown): string | null {
  if (typeof state !== 'object' || state === null || !('from' in state)) return null;
  const { from } = state;
  if (typeof from !== 'object' || from === null) return null;

  const path = `${readString(from, 'pathname')}${readString(from, 'search')}${readString(from, 'hash')}`;
  return isSafeInternalPath(path) ? path : null;
}

/**
 * 로그인 직후 갈 곳. 보호 화면에서 로그인으로 왔으면(`from`) 그 화면, 아니면 역할 기본 화면.
 * `from`이 다른 역할의 화면이면 그 화면의 RoleGuard가 접근 불가(SCR-034)를 보여 준다.
 */
export function resolvePostLoginPath(role: Role, state: unknown): string {
  return readRedirectFromPath(state) ?? ROLE_HOME_PATH[role];
}
