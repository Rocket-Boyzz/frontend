import {
  AxiosError,
  AxiosHeaders,
  type AxiosAdapter,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';
import { apiClient } from '../api/client';

/** 가짜 서버가 돌려줄 응답. status가 400 이상이면 axios 오류로 거절한다. */
export type MockApiReply = { status: number; data?: unknown } | 'network-error';

export interface MockApiCall {
  method: string;
  /** baseURL을 뺀 경로. 예: /companies/login */
  url: string;
  baseURL: string;
  body: unknown;
  headers: AxiosHeaders;
  withCredentials: boolean;
}

type MockApiHandler = (call: MockApiCall) => MockApiReply;

function parseBody(data: unknown): unknown {
  if (typeof data !== 'string') return data;
  try {
    return JSON.parse(data);
  } catch {
    // JSON이 아닌 본문은 문자열 그대로 확인한다.
    return data;
  }
}

/**
 * apiClient의 어댑터를 바꿔 실제 네트워크 없이 응답을 돌려준다(ROC-27).
 * 요청 인터셉터·baseURL·오류 변환은 실제 코드가 그대로 돈다. 테스트가 끝나면 restore를 부른다.
 */
export function mockApi(handler: MockApiHandler) {
  const originalAdapter = apiClient.defaults.adapter;
  const calls: MockApiCall[] = [];

  const adapter: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
    const call: MockApiCall = {
      method: (config.method ?? 'get').toUpperCase(),
      url: config.url ?? '',
      baseURL: config.baseURL ?? '',
      body: parseBody(config.data),
      headers: AxiosHeaders.from(config.headers),
      withCredentials: Boolean(config.withCredentials),
    };
    calls.push(call);
    const reply = handler(call);

    if (reply === 'network-error') {
      throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config, {});
    }

    const response: AxiosResponse = {
      status: reply.status,
      statusText: '',
      headers: {},
      config,
      data: reply.data,
    };
    if (reply.status >= 400) {
      throw new AxiosError('Request failed', AxiosError.ERR_BAD_RESPONSE, config, {}, response);
    }
    return response;
  };

  apiClient.defaults.adapter = adapter;

  return {
    calls,
    restore() {
      apiClient.defaults.adapter = originalAdapter;
    },
  };
}

/** 공통 오류 형식 응답 본문. */
export function errorBody(code: string, message: string, details?: unknown) {
  return { error: { code, message, requestId: 'req_test', details } };
}
