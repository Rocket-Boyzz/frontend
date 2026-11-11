import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { prepareOAuthLogin } from '../../auth/socialLogin';
import type { SocialProvider } from '../../components/auth';
import { navigateToExternalUrl } from '../../routes/externalNavigation';
import { readRedirectFromPath } from '../../routes/postLoginPath';
import { ConsumerLoginPage } from './ConsumerLoginPage';
import { SOCIAL_LOGIN_MESSAGES } from './socialLoginMessages';
import { useLoginNotice } from './useLoginNotice';

/**
 * SCR-002 소비자 로그인 연동(ROC-27). 제공자를 고르면 state를 저장하고 제공자 인가 화면으로 이동한다.
 * 결과는 콜백 화면(OAuthCallbackPage)이 받는다. 콜백이 실패하면 이 화면으로 돌아와 라우터 상태의 문구를 보인다.
 * 탈퇴한 소비자의 토큰 갱신이 거절돼 로그아웃됐으면 그 서버 문구도 같은 자리에 보인다(ROC-30).
 * SCR-003(소셜 모의 인증)은 연결하지 않는다. 백엔드가 제공자에게서 닉네임·연령대·성별을 받지 않아(NFR-007) 보여 줄 값이 없다.
 */
export function ConsumerLoginContainer() {
  const location = useLocation();
  const [isRedirecting, setIsRedirecting] = useState(false);
  // 라우터 상태의 문구는 처음 그릴 때 한 번 읽어 화면 상태로 옮긴다(history 상태는 useLoginNotice가 지운다).
  const notice = useLoginNotice();
  const [arrivalMessage] = useState(() => notice.socialLoginError ?? notice.signOutMessage);
  const [errorMessage, setErrorMessage] = useState(arrivalMessage);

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
      isErrorOnArrival={errorMessage !== undefined && errorMessage === arrivalMessage}
    />
  );
}
