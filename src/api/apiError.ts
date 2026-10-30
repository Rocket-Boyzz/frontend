import { AxiosError, AxiosHeaders, type AxiosResponse, isAxiosError } from 'axios';

/**
 * 서버 응답이 없거나 공통 오류 형식이 아닐 때 쓰는 클라이언트 전용 코드.
 * 서버 오류 코드와 섞이지 않도록 화면은 이 값으로 연결 실패를 구분한다.
 */
export const CLIENT_ERROR_CODES = {
  /** 응답을 받지 못함(네트워크 끊김, 시간 초과, CORS 차단 등). */
  network: 'NETWORK_ERROR',
  /** 응답은 받았지만 공통 오류 형식이 아님(프록시의 HTML 오류 페이지, 예상과 다른 성공 응답 등). */
  unexpectedResponse: 'UNEXPECTED_RESPONSE',
  /** axios 밖에서 난 오류. */
  unknown: 'UNKNOWN_ERROR',
} as const;

const CLIENT_ERROR_CODE_SET: ReadonlySet<string> = new Set(Object.values(CLIENT_ERROR_CODES));

/** 연결 실패·서버 내부 오류일 때 화면에 보이는 문구. 서버 내부 문구는 사용자에게 보이지 않는다. */
export const RETRY_LATER_MESSAGE = '서버와 연결하지 못했어요. 잠시 후 다시 시도해 주세요.';

/** 입력 오류의 필드별 이유(공통 오류 형식 `details.fields`). */
export interface ApiFieldError {
  field: string;
  reason: string;
}

export interface ApiErrorDetails {
  fields?: ApiFieldError[];
  [key: string]: unknown;
}

export interface ApiErrorInit {
  /** HTTP 상태. 응답을 받지 못했으면 null. */
  status: number | null;
  code: string;
  message: string;
  requestId?: string | null;
  details?: ApiErrorDetails;
  /** 응답을 시간 안에 받지 못함. 코드는 NETWORK_ERROR 그대로이고, 다시 시도 여부를 정할 때만 쓴다(ROC-32). */
  isTimeout?: boolean;
  /** 응답의 Retry-After를 밀리초로 바꾼 값(429·503). 행동 이벤트 재시도 대기에 쓴다(ROC-52). */
  retryAfterMs?: number;
}

/**
 * 백엔드 공통 오류 형식(`{ error: { code, message, requestId, details } }`)을 화면에서 다루는 형태.
 * 실패한 요청의 본문(비밀번호·사업자등록번호 원문)이 남지 않도록 원래 axios 오류를 cause로 담지 않는다.
 */
export class ApiError extends Error {
  readonly status: number | null;
  readonly code: string;
  readonly requestId: string | null;
  readonly details?: ApiErrorDetails;
  readonly isTimeout: boolean;
  readonly retryAfterMs?: number;

  constructor({
    status,
    code,
    message,
    requestId = null,
    details,
    isTimeout = false,
    retryAfterMs,
  }: ApiErrorInit) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    this.details = details;
    this.isTimeout = isTimeout;
    if (retryAfterMs !== undefined) this.retryAfterMs = retryAfterMs;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isFieldError(value: unknown): value is ApiFieldError {
  return isRecord(value) && typeof value.field === 'string' && typeof value.reason === 'string';
}

function readDetails(value: unknown): ApiErrorDetails | undefined {
  if (!isRecord(value)) return undefined;
  const { fields, ...rest } = value;
  if (!Array.isArray(fields)) return rest;
  return { ...rest, fields: fields.filter(isFieldError) };
}

/** Retry-After(초 또는 HTTP 날짜)를 밀리초로 읽는다. 없거나 읽을 수 없으면 undefined. */
function readRetryAfterMs(headers: AxiosResponse['headers'] | undefined): number | undefined {
  if (!isRecord(headers)) return undefined;
  // 응답 헤더는 AxiosHeaders이거나(실제 어댑터) 일반 객체다. 이름 대소문자와 상관없이 읽으려고 AxiosHeaders로 감싼다.
  const value = new AxiosHeaders(headers as Record<string, string>).get('retry-after');
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (/^[0-9]+$/.test(trimmed)) return Number(trimmed) * 1000;
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) return undefined;
  return Math.max(0, date - Date.now());
}

function readErrorBody(
  status: number,
  data: unknown,
  retryAfterMs: number | undefined,
): ApiError | null {
  if (!isRecord(data) || !isRecord(data.error)) return null;
  const { code, message, requestId, details } = data.error;
  if (typeof code !== 'string' || typeof message !== 'string') return null;
  return new ApiError({
    status,
    code,
    message,
    requestId: typeof requestId === 'string' ? requestId : null,
    details: readDetails(details),
    retryAfterMs,
  });
}

/** API 호출에서 난 오류를 ApiError로 바꾼다. 화면과 TanStack Query는 이 형태만 다룬다. */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;

  if (!isAxiosError(error)) {
    return new ApiError({ status: null, code: CLIENT_ERROR_CODES.unknown, message: '' });
  }

  const { response } = error;
  if (!response) {
    const isTimeout = error.code === AxiosError.ECONNABORTED || error.code === AxiosError.ETIMEDOUT;
    return new ApiError({ status: null, code: CLIENT_ERROR_CODES.network, message: '', isTimeout });
  }

  const retryAfterMs = readRetryAfterMs(response.headers);
  return (
    readErrorBody(response.status, response.data, retryAfterMs) ??
    new ApiError({
      status: response.status,
      code: CLIENT_ERROR_CODES.unexpectedResponse,
      message: '',
      retryAfterMs,
    })
  );
}

/** 성공 응답이 약속한 형태가 아닐 때 던지는 오류. */
export function unexpectedResponseError(status: number): ApiError {
  return new ApiError({ status, code: CLIENT_ERROR_CODES.unexpectedResponse, message: '' });
}

/**
 * 화면에 보일 오류 문구.
 * 업무 오류(4xx)는 서버 message를 그대로 쓰고, 연결 실패·서버 내부 오류(5xx)는 다시 시도 문구를 쓴다.
 */
export function getApiErrorMessage(error: ApiError): string {
  if (CLIENT_ERROR_CODE_SET.has(error.code)) return RETRY_LATER_MESSAGE;
  if (error.status !== null && error.status >= 500) return RETRY_LATER_MESSAGE;
  return error.message || RETRY_LATER_MESSAGE;
}
