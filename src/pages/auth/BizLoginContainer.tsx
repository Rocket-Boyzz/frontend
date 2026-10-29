import { loginCompany } from '../../api/auth';
import { BizLoginPage } from './BizLoginPage';
import { useCredentialLogin } from './useCredentialLogin';
import { useLoginNotice } from './useLoginNotice';

/**
 * SCR-014 기업 로그인 연동(ROC-27): POST /companies/login.
 * 정지 계정이라 토큰 갱신이 거절돼 로그아웃됐으면 서버 문구를 오류 자리에 보인다(ROC-30).
 */
export function BizLoginContainer() {
  const { signOutMessage } = useLoginNotice();
  const { submit, isSubmitting, errorMessage } = useCredentialLogin(
    loginCompany,
    (response) => ({
      role: 'company',
      accessToken: response.accessToken,
      company: response.company,
    }),
    signOutMessage,
  );

  return <BizLoginPage onSubmit={submit} isSubmitting={isSubmitting} errorMessage={errorMessage} />;
}
