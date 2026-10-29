import { loginCompany } from '../../api/auth';
import { BizLoginPage } from './BizLoginPage';
import { useCredentialLogin } from './useCredentialLogin';

/** SCR-014 기업 로그인 연동(ROC-27): POST /companies/login. */
export function BizLoginContainer() {
  const { submit, isSubmitting, errorMessage } = useCredentialLogin(loginCompany, (response) => ({
    role: 'company',
    accessToken: response.accessToken,
    company: response.company,
  }));

  return <BizLoginPage onSubmit={submit} isSubmitting={isSubmitting} errorMessage={errorMessage} />;
}
