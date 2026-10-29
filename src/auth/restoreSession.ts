import { ApiError, toApiError } from '../api/apiError';
import { getMyConsumerProfile, refreshAccessToken } from '../api/auth';
import { decodeAccessToken } from './accessToken';
import { type AuthSession, finishSessionRestore } from './session';

/**
 * 복원(갱신 + 소비자 내 정보 조회)을 기다리는 최대 시간. 두 요청을 합친 시간이다.
 * 복원 중에는 보호 화면과 랜딩이 비어 있으므로, 요청마다의 기본 시간 초과(10초)를 두 번 기다리지 않게 짧게 둔다.
 */
export const RESTORE_TIMEOUT_MS = 5000;

/** 로그인하지 않았거나 정지·탈퇴 계정이면 오는 응답. 정상 흐름이라 경고를 남기지 않는다. */
const EXPECTED_FAILURE_STATUSES: ReadonlySet<number> = new Set([401, 403]);

class RestoreTimeoutError extends Error {
  constructor() {
    super(`로그인 상태 복원이 ${RESTORE_TIMEOUT_MS}ms 안에 끝나지 않았습니다.`);
    this.name = 'RestoreTimeoutError';
  }
}

async function loadRestoredSession(signal: AbortSignal): Promise<AuthSession | null> {
  const { accessToken } = await refreshAccessToken({ signal });
  const claims = decodeAccessToken(accessToken);
  if (!claims) throw new Error('accessToken payload를 읽을 수 없습니다.');

  switch (claims.role) {
    case 'consumer': {
      // 세션에 넣기 전이라 토큰을 직접 넘긴다. 닉네임·profileComplete는 accessToken에 없다.
      const { profileComplete, ...consumer } = await getMyConsumerProfile(accessToken, { signal });
      return { role: 'consumer', accessToken, profileComplete, consumer };
    }
    case 'company':
      return { role: 'company', accessToken, company: { id: claims.accountId } };
    case 'operator':
      return { role: 'operator', accessToken, operator: { id: claims.accountId } };
  }
}

function warnUnexpectedFailure(error: unknown) {
  if (error instanceof RestoreTimeoutError) {
    console.warn('[auth] 로그인 상태 복원 시간이 지나 비로그인으로 시작합니다.', error.message);
    return;
  }
  const apiError = error instanceof ApiError ? error : null;
  if (apiError?.status != null && EXPECTED_FAILURE_STATUSES.has(apiError.status)) return;
  // 토큰이 섞이지 않도록 오류 코드만 남긴다.
  const code = apiError?.code ?? toApiError(error).code;
  console.warn('[auth] 로그인 상태를 복원하지 못해 비로그인으로 시작합니다.', code);
}

/**
 * 앱 시작 때 한 번 부른다(main.tsx, Mock 인증이 아닐 때만). ROC-30.
 * refreshToken 쿠키로 accessToken을 받고, 소비자는 내 정보까지 불러 로그인 상태를 되살린다.
 * 어떤 이유로든 실패하면(401·403·연결 실패·형식 오류·시간 상한 초과) 비로그인으로 확정한다.
 * 끝나기 전에는 loading이라 가드가 아무것도 그리지 않는다. 상한을 넘기면 진행 중인 요청을 취소한다.
 */
export async function restoreSession(): Promise<void> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new RestoreTimeoutError());
    }, RESTORE_TIMEOUT_MS);
  });

  let session: AuthSession | null = null;
  try {
    session = await Promise.race([loadRestoredSession(controller.signal), deadline]);
  } catch (error) {
    warnUnexpectedFailure(error);
  } finally {
    clearTimeout(timer);
  }
  finishSessionRestore(session);
}
