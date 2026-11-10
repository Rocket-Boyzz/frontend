import axios, { type AxiosInstance, type AxiosRequestConfig } from 'axios';
import { toApiError } from './apiError';
import { installSessionAuth } from './sessionAuth';

/** 백엔드 공통 경로(API 명세 Base URL). 브라우저는 이 경로 아래만 부른다. */
export const API_BASE_PATH = '/api/v1';

/**
 * 백엔드 요청 클라이언트를 만든다.
 * - apiOrigin이 비어 있으면 같은 출처의 `/api/v1`로 보낸다. 로컬 개발은 Vite 개발 서버 프록시(vite.config.ts)가 백엔드로 넘긴다.
 * - 절대 주소가 있으면 `{주소}/api/v1`로 보낸다. 다른 출처라 백엔드 CORS(출처 명시 + allowCredentials)가 필요하다.
 */
export function createApiClient(apiOrigin: string | undefined): AxiosInstance {
  const origin = apiOrigin?.trim().replace(/\/+$/, '');
  const client = axios.create({
    baseURL: origin ? `${origin}${API_BASE_PATH}` : API_BASE_PATH,
    timeout: 10000,
    // 로그인·가입 응답의 refreshToken HttpOnly 쿠키를 받고, 갱신·로그아웃(ROC-30) 때 다시 보내려면 필요하다.
    // 같은 출처면 없어도 쿠키가 오가지만, 다른 출처 배포를 위해 켜 둔다.
    withCredentials: true,
  });

  // 로그인했으면 accessToken을 붙인다. 요청이 Authorization을 직접 넣었으면(추가 정보 저장의 signupToken 등) 그대로 둔다.
  // 401이면 토큰을 갱신해 한 번 다시 보낸다(ROC-30).
  installSessionAuth(client);

  return client;
}

export const apiClient = createApiClient(import.meta.env.VITE_API_BASE_URL);

/**
 * 요청을 보내고, 응답 본문을 parse로 확인해 돌려준다.
 * 실패하면 ApiError만 던진다(화면은 axios 오류를 직접 다루지 않는다).
 */
async function requestJson<T>(
  config: AxiosRequestConfig,
  parse: (data: unknown, status: number) => T,
): Promise<T> {
  try {
    const response = await apiClient.request<unknown>(config);
    return parse(response.data, response.status);
  } catch (error) {
    throw toApiError(error);
  }
}

/** JSON 본문으로 POST한다. 본문이 없는 요청은 body에 undefined를 넘긴다. config로 취소 신호 등을 더 넘길 수 있다. */
export function postJson<T>(
  path: string,
  body: unknown,
  parse: (data: unknown, status: number) => T,
  config: Omit<AxiosRequestConfig, 'method' | 'url' | 'data'> = {},
): Promise<T> {
  return requestJson({ ...config, method: 'POST', url: path, data: body }, parse);
}

/** JSON 본문으로 PUT한다. config로 헤더 등을 더 넘길 수 있다. */
export function putJson<T>(
  path: string,
  body: unknown,
  parse: (data: unknown, status: number) => T,
  config: Omit<AxiosRequestConfig, 'method' | 'url' | 'data'> = {},
): Promise<T> {
  return requestJson({ ...config, method: 'PUT', url: path, data: body }, parse);
}

/** JSON 본문으로 PATCH한다. 일부 필드만 바꾸는 요청에 쓴다. config로 헤더 등을 더 넘길 수 있다. */
export function patchJson<T>(
  path: string,
  body: unknown,
  parse: (data: unknown, status: number) => T,
  config: Omit<AxiosRequestConfig, 'method' | 'url' | 'data'> = {},
): Promise<T> {
  return requestJson({ ...config, method: 'PATCH', url: path, data: body }, parse);
}

/** GET한다. config로 헤더 등을 더 넘길 수 있다. */
export function getJson<T>(
  path: string,
  parse: (data: unknown, status: number) => T,
  config: Omit<AxiosRequestConfig, 'method' | 'url'> = {},
): Promise<T> {
  return requestJson({ ...config, method: 'GET', url: path }, parse);
}
