import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { type ApiError, getApiErrorMessage } from '../../api/apiError';
import type { LoginRequest } from '../../api/auth';
import { type AuthSession, signIn } from '../../auth/session';

/** 아이디나 비밀번호가 비었을 때. 어느 칸인지 가리지 않는다(ADR-010의 로그인 실패 문구와 같은 방식). */
export const EMPTY_CREDENTIALS_MESSAGE = '아이디와 비밀번호를 입력해 주세요.';

/**
 * 아이디·비밀번호 로그인(기업 SCR-014, 운영자 SCR-024) 공통 연동.
 * 성공하면 세션만 바꾼다. 로그인 화면은 GuestOnlyGuard 안에 있어서, 로그인 상태가 되면 가드가 `from` 또는 역할 홈으로 보낸다.
 * initialErrorMessage는 들어올 때 받은 문구(정지 계정이라 로그아웃된 경우 등, ROC-30)다. 다시 로그인을 시도하면 지운다.
 */
export function useCredentialLogin<TResponse>(
  login: (body: LoginRequest) => Promise<TResponse>,
  toSession: (response: TResponse) => AuthSession,
  initialErrorMessage?: string,
) {
  const [validationMessage, setValidationMessage] = useState<string>();
  const [noticeMessage, setNoticeMessage] = useState(initialErrorMessage);
  const mutation = useMutation<TResponse, ApiError, LoginRequest>({
    mutationFn: login,
    onSuccess: (response) => signIn(toSession(response)),
  });

  function submit(values: LoginRequest) {
    setNoticeMessage(undefined);
    const loginId = values.loginId.trim();
    if (!loginId || !values.password) {
      mutation.reset();
      setValidationMessage(EMPTY_CREDENTIALS_MESSAGE);
      return;
    }
    setValidationMessage(undefined);
    mutation.mutate({ loginId, password: values.password });
  }

  const errorMessage =
    validationMessage ??
    (mutation.error ? getApiErrorMessage(mutation.error) : undefined) ??
    noticeMessage;

  return { submit, isSubmitting: mutation.isPending, errorMessage };
}
