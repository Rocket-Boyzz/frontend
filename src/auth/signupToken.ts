/**
 * 신규 소비자의 signupToken 보관(ROC-27). 추가 정보 저장(ROC-29)이 `PUT /consumers/me/profile`의 Bearer로 읽는다.
 * 서버 유효 시간(10분)에 맞춰 만료 시각을 함께 둔다. 받은 시각부터 세므로 실제 만료보다 조금 늦을 수 있고, 그때는 서버가 거절한다.
 * 탭을 닫으면 사라지도록 sessionStorage에 둔다.
 */

export const SIGNUP_TOKEN_STORAGE_KEY = 'naeil.auth.signupToken';
export const SIGNUP_TOKEN_TTL_MS = 10 * 60 * 1000;

interface StoredSignupToken {
  token: string;
  expiresAt: number;
}

function parseStored(raw: string): StoredSignupToken | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    // 직접 고쳐졌거나 깨진 값. 아래에서 없는 것으로 처리하고 지운다.
    return null;
  }
  if (typeof value !== 'object' || value === null) return null;
  const { token, expiresAt } = value as Record<string, unknown>;
  if (typeof token !== 'string' || token.length === 0 || typeof expiresAt !== 'number') return null;
  return { token, expiresAt };
}

export function saveSignupToken(token: string, now: number = Date.now()): void {
  const stored: StoredSignupToken = { token, expiresAt: now + SIGNUP_TOKEN_TTL_MS };
  sessionStorage.setItem(SIGNUP_TOKEN_STORAGE_KEY, JSON.stringify(stored));
}

/** 유효한 signupToken. 없거나 만료·손상됐으면 null이고 저장값을 지운다. */
export function readSignupToken(now: number = Date.now()): string | null {
  const raw = sessionStorage.getItem(SIGNUP_TOKEN_STORAGE_KEY);
  if (raw === null) return null;

  const stored = parseStored(raw);
  if (!stored || stored.expiresAt <= now) {
    clearSignupToken();
    return null;
  }
  return stored.token;
}

export function clearSignupToken(): void {
  sessionStorage.removeItem(SIGNUP_TOKEN_STORAGE_KEY);
}
