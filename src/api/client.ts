import axios, { type AxiosInstance } from 'axios';
import { getAccessToken } from '../auth/session';
import { ApiError, CLIENT_ERROR_CODES, toApiError } from './apiError';

/** 백엔드 공통 경로(API 명세 Base URL). 브라우저는 이 경로 아래만 부른다. */
export const API_BASE_PATH = '/api/v1';

/**
 * 백엔드 요청 클라이언트를 만든다.
 * 서버 주소가 없어도 앱은 시작한다(랜딩·개발용 Mock·미리보기는 API 없이 쓴다). 요청할 때만 CONFIG_ERROR로 실패한다.
 */
export function createApiClient(apiOrigin: string | undefined): AxiosInstance {
  const origin = apiOrigin?.trim();
  const client = axios.create({
    baseURL: origin ? `${origin.replace(/\/+$/, '')}${API_BASE_PATH}` : undefined,
    timeout: 10000,
    // 로그인·가입 응답의 refreshToken HttpOnly 쿠키를 받고, 갱신·로그아웃(ROC-30) 때 다시 보내려면 필요하다.
    withCredentials: true,
  });

  client.interceptors.request.use((config) => {
    if (!origin) {
      throw new ApiError({
        status: null,
        code: CLIENT_ERROR_CODES.config,
        message: 'VITE_API_BASE_URL이 설정되지 않았습니다.',
      });
    }
    // 로그인했으면 accessToken을 붙인다. 요청이 Authorization을 직접 넣었으면(추가 정보 저장의 signupToken 등) 그대로 둔다.
    const accessToken = getAccessToken();
    if (accessToken && !config.headers.has('Authorization')) {
      config.headers.set('Authorization', `Bearer ${accessToken}`);
    }
    return config;
  });

  return client;
}

const apiOrigin = import.meta.env.VITE_API_BASE_URL;

if (!apiOrigin?.trim()) {
  // 앱은 계속 띄우고, 개발자가 원인을 알 수 있게 한 번만 알린다. 비밀 값이 아니다.
  console.error(
    '[api] VITE_API_BASE_URL이 없어 API 요청이 모두 실패합니다. .env.local에 설정해 주세요.',
  );
}

export const apiClient = createApiClient(apiOrigin);

/**
 * JSON 본문으로 POST하고, 응답 본문을 parse로 확인해 돌려준다.
 * 실패하면 ApiError만 던진다(화면은 axios 오류를 직접 다루지 않는다).
 */
export async function postJson<T>(
  path: string,
  body: unknown,
  parse: (data: unknown, status: number) => T,
): Promise<T> {
  try {
    const response = await apiClient.post<unknown>(path, body);
    return parse(response.data, response.status);
  } catch (error) {
    throw toApiError(error);
  }
}
