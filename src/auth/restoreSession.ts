import { ApiError, toApiError } from '../api/apiError';
import { getMyConsumerProfile, refreshAccessToken } from '../api/auth';
import { decodeAccessToken } from './accessToken';
import { type AuthSession, finishSessionRestore } from './session';

/** 로그인하지 않았거나 정지·탈퇴 계정이면 오는 응답. 정상 흐름이라 경고를 남기지 않는다. */
const EXPECTED_FAILURE_STATUSES: ReadonlySet<number> = new Set([401, 403]);

async function loadRestoredSession(): Promise<AuthSession | null> {
  const { accessToken } = await refreshAccessToken();
  const claims = decodeAccessToken(accessToken);
  if (!claims) throw new Error('accessToken payload를 읽을 수 없습니다.');

  switch (claims.role) {
    case 'consumer': {
      // 세션에 넣기 전이라 토큰을 직접 넘긴다. 닉네임·profileComplete는 accessToken에 없다.
      const { profileComplete, ...consumer } = await getMyConsumerProfile(accessToken);
      return { role: 'consumer', accessToken, profileComplete, consumer };
    }
    case 'company':
      return { role: 'company', accessToken, company: { id: claims.accountId } };
    case 'operator':
      return { role: 'operator', accessToken, operator: { id: claims.accountId } };
  }
}

function warnUnexpectedFailure(error: unknown) {
  const apiError = error instanceof ApiError ? error : null;
  if (apiError?.status != null && EXPECTED_FAILURE_STATUSES.has(apiError.status)) return;
  // 토큰이 섞이지 않도록 오류 코드만 남긴다.
  const code = apiError?.code ?? toApiError(error).code;
  console.warn('[auth] 로그인 상태를 복원하지 못해 비로그인으로 시작합니다.', code);
}

/**
 * 앱 시작 때 한 번 부른다(main.tsx, Mock 인증이 아닐 때만). ROC-30.
 * refreshToken 쿠키로 accessToken을 받고, 소비자는 내 정보까지 불러 로그인 상태를 되살린다.
 * 어떤 이유로든 실패하면(401·403·연결 실패·형식 오류) 비로그인으로 확정한다. 끝나기 전에는 loading이라 가드가 아무것도 그리지 않는다.
 */
export async function restoreSession(): Promise<void> {
  let session: AuthSession | null = null;
  try {
    session = await loadRestoredSession();
  } catch (error) {
    warnUnexpectedFailure(error);
  }
  finishSessionRestore(session);
}
