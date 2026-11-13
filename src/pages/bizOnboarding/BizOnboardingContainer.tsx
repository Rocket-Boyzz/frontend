import { useAuth } from '../../auth/useAuth';
import { BizOnboardingPage } from './BizOnboardingPage';

/**
 * SCR-037 연결. 로그인한 기업 사용자도 온보딩을 그대로 보며 헤더만 바뀐다(2026-11-14 결정).
 * 소비자·운영자 로그인 상태와 비로그인에는 기본 헤더(로그인·시작하기)를 보인다.
 * 세션 복원 중(loading)에는 헤더 오른쪽을 빈 자리로 두어, 기본 헤더가 먼저 보였다가 바뀌는 깜빡임을 막는다.
 */
export function BizOnboardingContainer() {
  const auth = useAuth();
  const isCompanySignedIn = auth.status === 'authenticated' && auth.role === 'company';
  return (
    <BizOnboardingPage
      isCompanySignedIn={isCompanySignedIn}
      isAuthPending={auth.status === 'loading'}
    />
  );
}
