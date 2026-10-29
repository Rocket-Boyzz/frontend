import { loginOperator } from '../../api/auth';
import { AdminLoginPage } from './AdminLoginPage';
import { useCredentialLogin } from './useCredentialLogin';

/**
 * SCR-024 운영자 로그인 연동(ROC-27): POST /operators/login.
 * 로그아웃 후 Toast(showLoggedOutToast)는 로그아웃 처리(ROC-30)가 넘긴다.
 */
export function AdminLoginContainer() {
  const { submit, isSubmitting, errorMessage } = useCredentialLogin(loginOperator, (response) => ({
    role: 'operator',
    accessToken: response.accessToken,
    operator: response.operator,
  }));

  return (
    <AdminLoginPage onSubmit={submit} isSubmitting={isSubmitting} errorMessage={errorMessage} />
  );
}
