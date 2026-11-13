import { loginOperator } from '../../api/auth';
import { AdminLoginPage } from './AdminLoginPage';
import { useCredentialLogin } from './useCredentialLogin';
import { useLoginNotice } from './useLoginNotice';

/**
 * SCR-024 운영자 로그인 연동(ROC-27): POST /operators/login.
 * 운영자가 로그아웃하고 들어오면 "로그아웃했어요" Toast를 띄운다(ROC-30, 라우터 상태 loggedOut).
 */
export function AdminLoginContainer() {
  const { isLoggedOut, signOutMessage } = useLoginNotice();
  const { submit, isSubmitting, errorMessage } = useCredentialLogin(
    loginOperator,
    (response) => ({
      role: 'operator',
      accessToken: response.accessToken,
      operator: response.operator,
    }),
    signOutMessage,
  );

  return (
    <AdminLoginPage
      onSubmit={submit}
      isSubmitting={isSubmitting}
      errorMessage={errorMessage}
      isErrorOnArrival={errorMessage !== undefined && errorMessage === signOutMessage}
      showLoggedOutToast={isLoggedOut}
    />
  );
}
