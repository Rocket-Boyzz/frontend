import { generatePath } from 'react-router';
import { isSocialProvider, type SocialProvider } from '../components/auth/socialProviders';
import { isSafeInternalPath } from '../routes/postLoginPath';
import { ROUTES } from '../routes/paths';

/*
 * 소비자 소셜 로그인의 인가 요청과 콜백 확인(ROC-27).
 * 백엔드 ADR 요구: 인가 요청마다 예측할 수 없는 state를 새로 만들어 두고, 콜백의 state가 다르면 백엔드를 부르지 않는다.
 * 백엔드에는 인가 요청에 쓴 redirectUri를 그대로 보낸다. scope는 최소로 요청한다(NFR-007).
 */

export const OAUTH_PENDING_STORAGE_KEY = 'naeil.auth.oauthPending';

const STATE_BYTES = 32;

const AUTHORIZE_ENDPOINTS: Record<SocialProvider, string> = {
  kakao: 'https://kauth.kakao.com/oauth/authorize',
  naver: 'https://nid.naver.com/oauth2.0/authorize',
  google: 'https://accounts.google.com/o/oauth2/v2/auth',
};

/** 제공자별 추가 인가 파라미터. 카카오·네이버는 scope를 보내지 않고 콘솔의 동의 항목을 따른다. */
const EXTRA_AUTHORIZE_PARAMS: Record<SocialProvider, Record<string, string>> = {
  kakao: {},
  naver: {},
  google: { scope: 'openid' },
};

/** 인가 요청을 보낸 뒤 콜백에서 확인할 값. 탭마다 따로 두려고 sessionStorage에 둔다. */
interface PendingOAuthLogin {
  provider: SocialProvider;
  state: string;
  redirectUri: string;
  /** 로그인 후 돌아갈 화면(보호 화면에서 로그인으로 왔을 때). 외부 이동을 거치면 라우터 상태가 사라지므로 함께 둔다. */
  returnTo: string | null;
}

/** 제공자 앱 키(client id). 브라우저에 공개되는 값이다. 비어 있으면 그 제공자는 아직 쓸 수 없다. */
function readClientId(provider: SocialProvider): string | null {
  const clientIds: Record<SocialProvider, string | undefined> = {
    kakao: import.meta.env.VITE_OAUTH_KAKAO_CLIENT_ID,
    naver: import.meta.env.VITE_OAUTH_NAVER_CLIENT_ID,
    google: import.meta.env.VITE_OAUTH_GOOGLE_CLIENT_ID,
  };
  const clientId = clientIds[provider]?.trim();
  return clientId ? clientId : null;
}

function createOAuthState(): string {
  const bytes = new Uint8Array(STATE_BYTES);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** 제공자 콘솔과 백엔드 OAUTH_ALLOWED_REDIRECT_URIS에 등록해야 하는 콜백 주소. */
export function buildOAuthRedirectUri(
  provider: SocialProvider,
  origin: string = window.location.origin,
): string {
  return `${origin}${generatePath(ROUTES.consumerLoginCallback.path, { provider })}`;
}

function buildAuthorizeUrl(provider: SocialProvider, pending: PendingOAuthLogin, clientId: string) {
  const url = new URL(AUTHORIZE_ENDPOINTS[provider]);
  url.search = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: pending.redirectUri,
    ...EXTRA_AUTHORIZE_PARAMS[provider],
    state: pending.state,
  }).toString();
  return url.toString();
}

export type PrepareOAuthLoginResult =
  { ok: true; authorizeUrl: string } | { ok: false; reason: 'notConfigured' };

/**
 * 인가 요청을 준비한다. state를 새로 만들어 저장하고 제공자 인가 주소를 돌려준다(이동은 부른 쪽이 한다).
 * sessionStorage를 쓸 수 없으면(사생활 보호 모드 등) 예외가 난다.
 */
export function prepareOAuthLogin(
  provider: SocialProvider,
  returnTo: string | null,
): PrepareOAuthLoginResult {
  const clientId = readClientId(provider);
  if (!clientId) return { ok: false, reason: 'notConfigured' };

  const pending: PendingOAuthLogin = {
    provider,
    state: createOAuthState(),
    redirectUri: buildOAuthRedirectUri(provider),
    returnTo: isSafeInternalPath(returnTo) ? returnTo : null,
  };
  sessionStorage.setItem(OAUTH_PENDING_STORAGE_KEY, JSON.stringify(pending));
  return { ok: true, authorizeUrl: buildAuthorizeUrl(provider, pending, clientId) };
}

function parsePending(raw: string | null): PendingOAuthLogin | null {
  if (raw === null) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    // 깨진 값은 시작 기록이 없는 것으로 본다(state 불일치로 처리된다).
    return null;
  }
  if (typeof value !== 'object' || value === null) return null;
  const { provider, state, redirectUri, returnTo } = value as Record<string, unknown>;
  if (!isSocialProvider(provider) || typeof state !== 'string' || typeof redirectUri !== 'string') {
    return null;
  }
  return {
    provider,
    state,
    redirectUri,
    returnTo: isSafeInternalPath(returnTo) ? returnTo : null,
  };
}

/** 저장한 시작 기록을 꺼내고 지운다. 한 번 쓴 state는 다시 쓰지 않는다. */
function takePendingOAuthLogin(): PendingOAuthLogin | null {
  const raw = sessionStorage.getItem(OAUTH_PENDING_STORAGE_KEY);
  sessionStorage.removeItem(OAUTH_PENDING_STORAGE_KEY);
  return parsePending(raw);
}

export type OAuthCallbackFailure =
  'unsupportedProvider' | 'providerError' | 'stateMismatch' | 'missingCode';

export type OAuthCallbackResult =
  | {
      ok: true;
      provider: SocialProvider;
      code: string;
      state: string;
      redirectUri: string;
      returnTo: string | null;
    }
  | { ok: false; reason: OAuthCallbackFailure };

/**
 * 콜백 주소의 값을 확인한다. ok가 아니면 백엔드를 부르지 않는다.
 * 결과와 관계없이 시작 기록은 지운다.
 */
export function verifyOAuthCallback(
  providerParam: string | undefined,
  params: URLSearchParams,
): OAuthCallbackResult {
  const pending = takePendingOAuthLogin();

  if (!isSocialProvider(providerParam)) return { ok: false, reason: 'unsupportedProvider' };
  if (params.has('error')) return { ok: false, reason: 'providerError' };

  const state = params.get('state');
  if (!pending || pending.provider !== providerParam || !state || state !== pending.state) {
    return { ok: false, reason: 'stateMismatch' };
  }

  const code = params.get('code');
  if (!code) return { ok: false, reason: 'missingCode' };

  return {
    ok: true,
    provider: providerParam,
    code,
    state,
    redirectUri: pending.redirectUri,
    returnTo: pending.returnTo,
  };
}
