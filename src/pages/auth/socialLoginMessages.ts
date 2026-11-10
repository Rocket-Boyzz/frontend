import type { OAuthCallbackFailure } from '../../auth/socialLogin';
import { SOCIAL_PROVIDER_META, type SocialProvider } from '../../components/auth/socialProviders';

/**
 * 소비자 소셜 로그인(SCR-002) 문구. Figma에 없는 상태라 기존 화면 문구 말투에 맞춰 정했다(ROC-27).
 * 서버가 사용자용 문구를 주는 오류(ACCOUNT_WITHDRAWN 등)는 서버 message를 그대로 쓴다.
 */
export const SOCIAL_LOGIN_MESSAGES = {
  /** 콜백 화면에서 백엔드 응답을 기다리는 동안의 제목. */
  signingIn: '로그인하고 있어요',
  signingInDescription: '잠시만 기다려 주세요.',
  /** 제공자 앱 키(VITE_OAUTH_*_CLIENT_ID)가 비어 있을 때. */
  notConfigured: (provider: SocialProvider) =>
    `${SOCIAL_PROVIDER_META[provider].name} 로그인은 준비 중이에요. 다른 계정으로 시작해 주세요.`,
  /** state를 저장할 수 없을 때(브라우저 저장소 차단 등). */
  storageUnavailable:
    '브라우저 저장소를 쓸 수 없어 로그인을 시작하지 못했어요. 브라우저 설정을 확인해 주세요.',
  /** 인가 코드 거부·만료(400 INVALID_INPUT). 서버 문구는 입력 오류용이라 쓰지 않는다. */
  invalidAuthorization: '소셜 로그인 정보가 만료되었어요. 처음부터 다시 시도해 주세요.',
  callback: {
    unsupportedProvider:
      '지원하지 않는 로그인 방식이에요. 카카오·네이버·Google 중에서 골라 주세요.',
    providerError: '소셜 로그인을 마치지 못했어요. 다시 시도해 주세요.',
    stateMismatch: '로그인 요청을 확인하지 못했어요. 처음부터 다시 시도해 주세요.',
    missingCode: '소셜 로그인을 마치지 못했어요. 다시 시도해 주세요.',
  } satisfies Record<OAuthCallbackFailure, string>,
} as const;

/** 콜백에서 실패해 /login으로 돌려보낼 때 넘기는 라우터 상태. */
export interface SocialLoginErrorState {
  socialLoginError: string;
}

/** /login의 라우터 상태에서 콜백 실패 문구를 읽는다. */
export function readSocialLoginError(state: unknown): string | undefined {
  if (typeof state !== 'object' || state === null || !('socialLoginError' in state)) {
    return undefined;
  }
  return typeof state.socialLoginError === 'string' ? state.socialLoginError : undefined;
}
