import axios from 'axios';
import { getAccessToken } from '../auth/session';
import { toApiError } from './apiError';

const apiOrigin = import.meta.env.VITE_API_BASE_URL;

if (!apiOrigin) {
  throw new Error('VITE_API_BASE_URL을 .env.local에 설정해 주세요.');
}

/** 백엔드 공통 경로(API 명세 Base URL). 브라우저는 이 경로 아래만 부른다. */
export const API_BASE_PATH = '/api/v1';

export const apiClient = axios.create({
  baseURL: `${apiOrigin.replace(/\/+$/, '')}${API_BASE_PATH}`,
  timeout: 10000,
  // 로그인·가입 응답의 refreshToken HttpOnly 쿠키를 받고, 갱신·로그아웃(ROC-30) 때 다시 보내려면 필요하다.
  withCredentials: true,
});

// 로그인했으면 accessToken을 붙인다. 요청이 Authorization을 직접 넣었으면(추가 정보 저장의 signupToken 등) 그대로 둔다.
apiClient.interceptors.request.use((config) => {
  const accessToken = getAccessToken();
  if (accessToken && !config.headers.has('Authorization')) {
    config.headers.set('Authorization', `Bearer ${accessToken}`);
  }
  return config;
});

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
