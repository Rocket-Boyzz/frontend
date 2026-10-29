import {
  AxiosHeaders,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
  isAxiosError,
} from 'axios';
import { clearSession, getAccessToken, getSession, replaceAccessToken } from '../auth/session';
import { toApiError } from './apiError';
import { AUTH_LOGOUT_PATH, AUTH_REFRESH_PATH, parseRefreshResponse } from './refreshResponse';

declare module 'axios' {
  interface AxiosRequestConfig {
    /** 요청 인터셉터가 세션 accessToken을 붙였으면 그 값. 401일 때 갱신할지 정하는 데 쓴다(ROC-30). */
    sessionAccessToken?: string;
    /** 401 뒤 토큰을 갱신하고 다시 보낸 요청. 한 번만 다시 보낸다(ROC-30). */
    isAuthRetry?: boolean;
  }
}

/** 401이어도 갱신하지 않는 경로. 갱신·로그아웃 자체가 401이면 다시 갱신해도 소용없다. */
const NO_REFRESH_PATHS: ReadonlySet<string> = new Set([AUTH_REFRESH_PATH, AUTH_LOGOUT_PATH]);

/** 갱신이 이 상태로 거절되면 refreshToken을 더 쓸 수 없으므로 로그인 상태를 끝낸다. */
const REFRESH_REJECTED_STATUSES: ReadonlySet<number> = new Set([401, 403]);

/** 로그인 화면에 서버 문구를 그대로 보여 주는 갱신 거절 코드(정지 기업·탈퇴 소비자). */
const SIGN_OUT_MESSAGE_CODES: ReadonlySet<string> = new Set([
  'ACCOUNT_SUSPENDED',
  'ACCOUNT_WITHDRAWN',
]);

/**
 * 세션 accessToken을 요청에 붙이고, 401이면 토큰을 갱신해 한 번 다시 보낸다(ROC-27·30).
 *
 * 갱신·재시도 대상은 이 인터셉터가 세션 토큰을 붙인 요청뿐이다. 그래서 아래 요청은 401이어도 그대로 실패한다.
 * - 비로그인 요청(로그인·가입): 붙인 토큰이 없다.
 * - Authorization을 직접 넣은 요청(추가 정보 저장의 signupToken, 복원 중 내 정보 조회): 덮어쓰지 않으므로 붙인 토큰이 없다.
 * - 갱신·로그아웃 요청 자체, 이미 다시 보낸 요청.
 *
 * 동시에 여러 요청이 401을 받으면 갱신 요청 하나를 함께 기다린다.
 * 갱신이 401·403이면 세션을 비우고(만료), 가드가 그 역할의 로그인 화면으로 보낸다. 연결 실패·5xx면 로그인 상태는 둔다.
 */
export function installSessionAuth(client: AxiosInstance): void {
  let pendingRefresh: Promise<string | null> | null = null;

  client.interceptors.request.use((config) => {
    const accessToken = getAccessToken();
    if (accessToken && !config.headers.has('Authorization')) {
      config.headers.set('Authorization', `Bearer ${accessToken}`);
      config.sessionAccessToken = accessToken;
    }
    return config;
  });

  /** 갱신한 accessToken. 갱신하지 못했으면 null. */
  async function refreshSession(expiredToken: string): Promise<string | null> {
    const role = getSession()?.role;
    try {
      const response = await client.post<unknown>(AUTH_REFRESH_PATH);
      const { accessToken } = parseRefreshResponse(response.data, response.status);
      // 갱신을 기다리는 사이 로그아웃했거나 다른 계정으로 로그인했으면 그 세션에 이 토큰을 넣지 않는다.
      if (getAccessToken() !== expiredToken) return null;
      replaceAccessToken(accessToken);
      return accessToken;
    } catch (error) {
      const apiError = toApiError(error);
      const isRejected = apiError.status !== null && REFRESH_REJECTED_STATUSES.has(apiError.status);
      if (isRejected && role && getAccessToken() === expiredToken) {
        const message = SIGN_OUT_MESSAGE_CODES.has(apiError.code) ? apiError.message : undefined;
        clearSession({ role, reason: 'expired', ...(message && { message }) });
      }
      return null;
    }
  }

  function refreshOnce(expiredToken: string): Promise<string | null> {
    pendingRefresh ??= refreshSession(expiredToken).finally(() => {
      pendingRefresh = null;
    });
    return pendingRefresh;
  }

  /** 다시 보낼 요청 설정. 다시 보내지 않으면 null. */
  async function prepareRetry(error: unknown): Promise<InternalAxiosRequestConfig | null> {
    if (!isAxiosError(error) || error.response?.status !== 401 || !error.config) return null;

    const { config } = error;
    const usedToken = config.sessionAccessToken;
    if (!usedToken || config.isAuthRetry || NO_REFRESH_PATHS.has(config.url ?? '')) return null;

    const currentToken = getAccessToken();
    // 응답을 기다리는 사이 로그아웃했다.
    if (currentToken === null) return null;
    // 다른 요청이 이미 갱신을 마쳤으면 그 토큰으로 바로 다시 보낸다.
    const nextToken = currentToken === usedToken ? await refreshOnce(usedToken) : currentToken;
    if (nextToken === null) return null;

    // AxiosHeaders.from은 같은 객체를 돌려주므로, 처음 요청의 헤더를 바꾸지 않도록 복사한다.
    const headers = new AxiosHeaders(config.headers);
    headers.set('Authorization', `Bearer ${nextToken}`);
    return { ...config, headers, isAuthRetry: true, sessionAccessToken: undefined };
  }

  client.interceptors.response.use(undefined, async (error: unknown) => {
    const retryConfig = await prepareRetry(error);
    if (!retryConfig) throw error;
    return client.request(retryConfig);
  });
}
