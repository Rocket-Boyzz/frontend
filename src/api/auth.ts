import type { SocialProvider } from '../components/auth/socialProviders';
import { unexpectedResponseError } from './apiError';
import { getJson, postJson, putJson } from './client';
import {
  AUTH_LOGOUT_PATH,
  AUTH_REFRESH_PATH,
  parseRefreshResponse,
  type RefreshTokenResponse,
} from './refreshResponse';

/*
 * 가입·로그인 API(백엔드 develop 구현 기준). 필드 이름은 백엔드와 같다.
 * refreshToken은 HttpOnly 쿠키로만 오므로 응답 본문에 없다. 갱신·로그아웃·내 정보는 ROC-30.
 */

export type TokenType = 'Bearer';

export interface ConsumerSummary {
  id: string;
  nickname: string;
  /** 서버 값 그대로(연령대 구간이 문서마다 달라 화면 목록으로 좁히지 않는다). */
  ageGroup: string;
  gender: string;
}

export interface CompanySummary {
  id: string;
  name: string;
  /** 가린 사업자등록번호(예: 123-45-*****). */
  maskedBizRegNo: string;
}

export interface OperatorSummary {
  id: string;
  loginId: string;
}

export interface LoginRequest {
  loginId: string;
  password: string;
}

export interface ConsumerOAuthRequest {
  code: string;
  /** 인가 요청에 쓴 redirect_uri와 같은 값. */
  redirectUri: string;
  /** 네이버만 필수. 다른 제공자는 서버가 무시한다. */
  state?: string;
}

export interface ExistingConsumerOAuthResponse {
  isNew: false;
  profileComplete: true;
  accessToken: string;
  tokenType: TokenType;
  consumer: ConsumerSummary;
}

/** 신규 소비자. 계정·accessToken·쿠키는 아직 없고, 추가 정보 저장(ROC-29)에 쓸 signupToken(10분 유효)만 있다. */
export interface NewConsumerOAuthResponse {
  isNew: true;
  profileComplete: false;
  signupToken: string;
}

export type ConsumerOAuthResponse = ExistingConsumerOAuthResponse | NewConsumerOAuthResponse;

export interface CompanySignupRequest {
  name: string;
  /** 숫자 10자리. 하이픈은 서버가 지우지만 화면에서 지워 보낸다. */
  bizRegNo: string;
  loginId: string;
  password: string;
  passwordConfirm: string;
}

/** 번호 확인 요청. 가입 요청과 같은 규칙으로 회사명·사업자등록번호를 본다. */
export interface CompanyBizNoCheckRequest {
  name: string;
  /** 숫자 10자리. 하이픈은 서버가 지우지만 화면에서 지워 보낸다. */
  bizRegNo: string;
}

/** 가입할 수 있는 번호일 때의 응답. 가입 불가는 오류로 거부하므로 available은 언제나 true다. */
export interface CompanyBizNoCheckResponse {
  available: true;
  /** 가린 사업자등록번호(예: 123-45-*****). */
  maskedBizRegNo: string;
}

export interface CompanyAuthResponse {
  accessToken: string;
  tokenType: TokenType;
  company: CompanySummary;
}

export interface OperatorLoginResponse {
  accessToken: string;
  tokenType: TokenType;
  operator: OperatorSummary;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

/** 요약 객체는 id만 확인한다. 나머지 필드는 표시용이라 서버 형식을 믿는다. */
function readSummary<T>(value: unknown): T | null {
  return isRecord(value) && isNonEmptyString(value.id) ? (value as T) : null;
}

function readTokenResponse<K extends string, S>(
  data: unknown,
  status: number,
  summaryKey: K,
): { accessToken: string; tokenType: TokenType } & Record<K, S> {
  if (!isRecord(data) || !isNonEmptyString(data.accessToken)) throw unexpectedResponseError(status);
  const summary = readSummary<S>(data[summaryKey]);
  if (!summary) throw unexpectedResponseError(status);
  return { accessToken: data.accessToken, tokenType: 'Bearer', [summaryKey]: summary } as {
    accessToken: string;
    tokenType: TokenType;
  } & Record<K, S>;
}

function parseConsumerOAuthResponse(data: unknown, status: number): ConsumerOAuthResponse {
  if (!isRecord(data)) throw unexpectedResponseError(status);

  if (data.isNew === true) {
    if (!isNonEmptyString(data.signupToken)) throw unexpectedResponseError(status);
    return { isNew: true, profileComplete: false, signupToken: data.signupToken };
  }

  if (data.isNew === false) {
    const { accessToken, tokenType, consumer } = readTokenResponse<'consumer', ConsumerSummary>(
      data,
      status,
      'consumer',
    );
    return { isNew: false, profileComplete: true, accessToken, tokenType, consumer };
  }

  throw unexpectedResponseError(status);
}

/** 소비자 소셜 로그인(가입 겸용). 처음 온 소비자면 isNew=true와 signupToken을 받는다. */
export function loginConsumerWithOAuth(
  provider: SocialProvider,
  body: ConsumerOAuthRequest,
): Promise<ConsumerOAuthResponse> {
  return postJson(`/consumers/oauth/${provider}`, body, parseConsumerOAuthResponse);
}

/** 기업 가입. 성공(201)하면 바로 로그인 상태가 된다. */
export function signupCompany(body: CompanySignupRequest): Promise<CompanyAuthResponse> {
  return postJson('/companies', body, (data, status) =>
    readTokenResponse<'company', CompanySummary>(data, status, 'company'),
  );
}

function parseBizNoCheckResponse(data: unknown, status: number): CompanyBizNoCheckResponse {
  if (!isRecord(data) || data.available !== true || !isNonEmptyString(data.maskedBizRegNo)) {
    throw unexpectedResponseError(status);
  }
  return { available: true, maskedBizRegNo: data.maskedBizRegNo };
}

/**
 * 기업 가입 1단계 번호 확인(POST /companies/bizno-check). 가입할 수 있는 번호면 200, 아니면 가입 API와 같은 오류 코드로 거부한다.
 * 이미 가입된 번호는 409 BIZ_REG_NO_TAKEN이다.
 */
export function checkCompanyBizNo(
  body: CompanyBizNoCheckRequest,
): Promise<CompanyBizNoCheckResponse> {
  return postJson('/companies/bizno-check', body, parseBizNoCheckResponse);
}

export function loginCompany(body: LoginRequest): Promise<CompanyAuthResponse> {
  return postJson('/companies/login', body, (data, status) =>
    readTokenResponse<'company', CompanySummary>(data, status, 'company'),
  );
}

export function loginOperator(body: LoginRequest): Promise<OperatorLoginResponse> {
  return postJson('/operators/login', body, (data, status) =>
    readTokenResponse<'operator', OperatorSummary>(data, status, 'operator'),
  );
}

/** 요청 취소 신호. 새로고침 복원이 시간 상한을 넘기면 진행 중인 요청을 취소한다(ROC-30). */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** GET /consumers/me 응답. 계정이 있는 소비자는 추가 정보까지 마쳤으므로 profileComplete는 항상 true다. */
export interface ConsumerProfile extends ConsumerSummary {
  profileComplete: boolean;
}

function parseConsumerProfile(data: unknown, status: number): ConsumerProfile {
  const summary = readSummary<ConsumerSummary>(data);
  if (!summary || !isRecord(data) || typeof data.profileComplete !== 'boolean') {
    throw unexpectedResponseError(status);
  }
  return { ...summary, profileComplete: data.profileComplete };
}

/**
 * accessToken을 다시 발급받는다. 본문 없이 refreshToken 쿠키만 보낸다.
 * 쿠키가 없거나 만료되면 401 UNAUTHORIZED, 정지 기업·탈퇴 소비자는 403(ACCOUNT_SUSPENDED·ACCOUNT_WITHDRAWN).
 */
export function refreshAccessToken({ signal }: RequestOptions = {}): Promise<RefreshTokenResponse> {
  return postJson(AUTH_REFRESH_PATH, undefined, parseRefreshResponse, { signal });
}

/** 로그아웃. 서버는 refreshToken 쿠키를 지우는 응답(204)만 준다. 이미 발급된 accessToken은 만료까지 유효하다. */
export function logout(): Promise<void> {
  return postJson(AUTH_LOGOUT_PATH, undefined, () => undefined);
}

/**
 * 소비자 내 정보. 새로고침 복원처럼 세션에 넣기 전의 accessToken으로 부를 때는 그 토큰을 넘긴다.
 * Authorization을 직접 넣은 요청이라 401이어도 토큰 갱신·재시도를 하지 않는다.
 */
export function getMyConsumerProfile(
  accessToken?: string,
  { signal }: RequestOptions = {},
): Promise<ConsumerProfile> {
  return getJson('/consumers/me', parseConsumerProfile, {
    signal,
    ...(accessToken && { headers: { Authorization: `Bearer ${accessToken}` } }),
  });
}

/** 신규 소비자 가입 완료 요청. 닉네임은 소비자가 직접 입력한다(NFR-007). */
export interface ConsumerSignupRequest {
  nickname: string;
  /** 5구간 값(10대·20대·30대·40대·50대+). */
  ageGroup: string;
  /** 여·남. */
  gender: string;
}

/** 가입 완료 응답. 이 응답과 refreshToken 쿠키로 소비자 로그인 상태가 된다. */
export interface ConsumerSignupResponse {
  accessToken: string;
  tokenType: TokenType;
  profileComplete: true;
  consumer: ConsumerSummary;
}

function parseConsumerSignupResponse(data: unknown, status: number): ConsumerSignupResponse {
  const summary = readSummary<ConsumerSummary>(data);
  if (!summary || !isRecord(data) || !isNonEmptyString(data.accessToken)) {
    throw unexpectedResponseError(status);
  }
  const { id, nickname, ageGroup, gender } = summary;
  return {
    accessToken: data.accessToken,
    tokenType: 'Bearer',
    profileComplete: true,
    consumer: { id, nickname, ageGroup, gender },
  };
}

/**
 * 신규 소비자 가입 완료(PUT /consumers/me/profile, ROC-29).
 * accessToken이 아니라 소셜 로그인에서 받은 signupToken(10분)을 Bearer로 직접 넣는다.
 * Authorization을 직접 넣은 요청이라 401이어도 토큰 갱신·재시도를 하지 않는다(ROC-30).
 */
export function completeConsumerSignup(
  signupToken: string,
  body: ConsumerSignupRequest,
): Promise<ConsumerSignupResponse> {
  return putJson('/consumers/me/profile', body, parseConsumerSignupResponse, {
    headers: { Authorization: `Bearer ${signupToken}` },
  });
}
