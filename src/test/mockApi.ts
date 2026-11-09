import {
  AxiosError,
  AxiosHeaders,
  CanceledError,
  type AxiosAdapter,
  type AxiosResponse,
  type GenericAbortSignal,
  type InternalAxiosRequestConfig,
} from 'axios';
import { apiClient } from '../api/client';

/**
 * 가짜 서버가 돌려줄 응답. status가 400 이상이면 axios 오류로 거절한다.
 * delayMs가 있으면 그만큼 기다렸다가 응답한다. headers는 응답 헤더(Retry-After 등)다. 'no-response'는 응답하지 않는다(요청을 취소하면 실제 axios처럼 CanceledError).
 */
export type MockApiReply =
  | { status: number; data?: unknown; delayMs?: number; headers?: Record<string, string> }
  | 'network-error'
  | 'timeout'
  | 'no-response';

export interface MockApiCall {
  method: string;
  /** baseURL을 뺀 경로. 예: /companies/login */
  url: string;
  baseURL: string;
  body: unknown;
  headers: AxiosHeaders;
  withCredentials: boolean;
  /** 요청에 적용된 시간 제한(ms). 요청이 따로 정하지 않으면 apiClient 기본값이다. */
  timeout: number;
  /** 요청에 넘긴 취소 신호. */
  signal?: GenericAbortSignal;
}

type MockApiHandler = (call: MockApiCall) => MockApiReply | Promise<MockApiReply>;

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
      timeout: config.timeout ?? 0,
      signal: config.signal,
    };
    calls.push(call);
    const reply = await handler(call);

    if (reply === 'network-error') {
      throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config, {});
    }

    if (reply === 'timeout') {
      throw new AxiosError('timeout of 10000ms exceeded', AxiosError.ECONNABORTED, config, {});
    }

    if (reply === 'no-response') {
      return new Promise<AxiosResponse>((_, reject) => {
        config.signal?.addEventListener?.('abort', () => {
          reject(new CanceledError(undefined, undefined, config));
        });
      });
    }

    if (reply.delayMs) {
      await new Promise((resolve) => setTimeout(resolve, reply.delayMs));
    }

    const response: AxiosResponse = {
      status: reply.status,
      statusText: '',
      headers: reply.headers ?? {},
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
