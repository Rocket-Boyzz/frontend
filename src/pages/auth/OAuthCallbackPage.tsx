import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { type ApiError, getApiErrorMessage } from '../../api/apiError';
import {
  type ConsumerOAuthRequest,
  type ConsumerOAuthResponse,
  loginConsumerWithOAuth,
} from '../../api/auth';
import { saveLoginProvider } from '../../auth/loginMethod';
import { signIn, startConsumerSignup } from '../../auth/session';
import { verifyOAuthCallback } from '../../auth/socialLogin';
import type { SocialProvider } from '../../components/auth';
import { PageMessage } from '../../components/PageMessage';
import { ROUTES } from '../../routes/paths';
import { ROLE_HOME_PATH } from '../../routes/rolePaths';
import { type SocialLoginErrorState, SOCIAL_LOGIN_MESSAGES } from './socialLoginMessages';

interface OAuthLoginVariables {
  provider: SocialProvider;
  body: ConsumerOAuthRequest;
  returnTo: string | null;
}

/** 백엔드 오류를 /login에 보일 문구로 바꾼다. 인가 코드 거부·만료(400)는 처음부터 다시 하라고 안내한다. */
function toSocialLoginErrorMessage(error: ApiError): string {
  if (error.code === 'INVALID_INPUT') return SOCIAL_LOGIN_MESSAGES.invalidAuthorization;
  return getApiErrorMessage(error);
}

/**
 * 소셜 제공자 인가 후 돌아오는 콜백(/oauth/callback/:provider, ROC-27).
 * state·code를 확인하고 맞을 때만 백엔드를 부른다. 결과에 따라 /home(또는 시작 전 화면)·/join·/login으로 보낸다.
 * 로그인 상태와 관계없이 처리해야 해서 가드 밖에 둔다.
 */
export function OAuthCallbackPage() {
  const { provider } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const hasStartedRef = useRef(false);

  const { mutate } = useMutation<ConsumerOAuthResponse, ApiError, OAuthLoginVariables>({
    mutationFn: ({ provider: target, body }) => loginConsumerWithOAuth(target, body),
    onSuccess: (response, { provider: loggedInProvider, returnTo }) => {
      // 마이페이지 프로필 카드의 "카카오 로그인" 표시용(ROC-39). 신규 회원은 추가 정보 입력을 마친 뒤 로그인하므로 여기서 먼저 기억한다.
      saveLoginProvider(loggedInProvider);
      if (response.isNew) {
        startConsumerSignup(response.signupToken);
        navigate(ROUTES.join.path, { replace: true });
        return;
      }
      signIn({
        role: 'consumer',
        accessToken: response.accessToken,
        profileComplete: response.profileComplete,
        consumer: response.consumer,
      });
      navigate(returnTo ?? ROLE_HOME_PATH.consumer, { replace: true });
    },
    onError: (error) => {
      const state: SocialLoginErrorState = { socialLoginError: toSocialLoginErrorMessage(error) };
      navigate(ROUTES.consumerLogin.path, { replace: true, state });
    },
  });

  useEffect(() => {
    // 저장한 state는 한 번 쓰면 지워진다. 개발 모드(StrictMode)가 effect를 두 번 실행해도 한 번만 확인하고 한 번만 부른다.
    if (hasStartedRef.current) return;
    hasStartedRef.current = true;

    const result = verifyOAuthCallback(provider, searchParams);
    if (!result.ok) {
      const state: SocialLoginErrorState = {
        socialLoginError: SOCIAL_LOGIN_MESSAGES.callback[result.reason],
      };
      navigate(ROUTES.consumerLogin.path, { replace: true, state });
      return;
    }

    mutate({
      provider: result.provider,
      // state는 네이버만 필수이고 다른 제공자는 서버가 무시한다. 제공자별로 나누지 않고 함께 보낸다.
      body: { code: result.code, redirectUri: result.redirectUri, state: result.state },
      returnTo: result.returnTo,
    });
  }, [provider, searchParams, navigate, mutate]);

  return (
    <div role="status" aria-busy="true">
      <PageMessage
        screenId={ROUTES.consumerLoginCallback.screenId}
        title={SOCIAL_LOGIN_MESSAGES.signingIn}
        description={SOCIAL_LOGIN_MESSAGES.signingInDescription}
      />
    </div>
  );
}
