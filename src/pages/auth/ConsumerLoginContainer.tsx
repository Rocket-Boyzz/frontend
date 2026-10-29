import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { prepareOAuthLogin } from '../../auth/socialLogin';
import type { SocialProvider } from '../../components/auth';
import { navigateToExternalUrl } from '../../routes/externalNavigation';
import { readRedirectFromPath } from '../../routes/postLoginPath';
import { ConsumerLoginPage } from './ConsumerLoginPage';
import { readSocialLoginError, SOCIAL_LOGIN_MESSAGES } from './socialLoginMessages';

/**
 * SCR-002 소비자 로그인 연동(ROC-27). 제공자를 고르면 state를 저장하고 제공자 인가 화면으로 이동한다.
 * 결과는 콜백 화면(OAuthCallbackPage)이 받는다. 콜백이 실패하면 이 화면으로 돌아와 라우터 상태의 문구를 보인다.
 * SCR-003(소셜 모의 인증)은 연결하지 않는다. 백엔드가 제공자에게서 닉네임·연령대·성별을 받지 않아(NFR-007) 보여 줄 값이 없다.
 */
export function ConsumerLoginContainer() {
  const location = useLocation();
  const navigate = useNavigate();
  const [isRedirecting, setIsRedirecting] = useState(false);
  // 콜백 실패 문구는 처음 그릴 때 한 번 읽어 화면 상태로 옮긴다(아래에서 history 상태는 지운다).
  const [errorMessage, setErrorMessage] = useState(() => readSocialLoginError(location.state));
  const hasCallbackErrorInHistory = readSocialLoginError(location.state) !== undefined;

  useEffect(() => {
    // history 상태에 남겨 두면 새로고침·뒤로 가기 때마다 지난 실패 문구가 다시 보인다.
    if (hasCallbackErrorInHistory) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [hasCallbackErrorInHistory, location.pathname, navigate]);

  useEffect(() => {
    // 제공자 화면에서 뒤로 가기로 돌아오면 브라우저가 이 화면을 그대로 되살릴 수 있다(bfcache). 버튼 잠금을 푼다.
    function handlePageShow(event: PageTransitionEvent) {
      if (event.persisted) setIsRedirecting(false);
    }
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, []);

  function handleSelectProvider(provider: SocialProvider) {
    let result: ReturnType<typeof prepareOAuthLogin>;
    try {
      result = prepareOAuthLogin(provider, readRedirectFromPath(location.state));
    } catch (error) {
      console.error('[auth] 소셜 로그인 시작 정보를 저장하지 못했습니다.', error);
      setErrorMessage(SOCIAL_LOGIN_MESSAGES.storageUnavailable);
      return;
    }

    if (!result.ok) {
      setErrorMessage(SOCIAL_LOGIN_MESSAGES.notConfigured(provider));
      return;
    }

    setErrorMessage(undefined);
    setIsRedirecting(true);
    navigateToExternalUrl(result.authorizeUrl);
  }

  return (
    <ConsumerLoginPage
      onSelectProvider={handleSelectProvider}
      isPending={isRedirecting}
      errorMessage={errorMessage}
    />
  );
}
