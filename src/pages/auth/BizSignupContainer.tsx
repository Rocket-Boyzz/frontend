import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { Navigate, useLocation } from 'react-router';
import type { ApiError } from '../../api/apiError';
import {
  checkCompanyBizNo,
  type CompanyAuthResponse,
  type CompanyBizNoCheckRequest,
  type CompanyBizNoCheckResponse,
  type CompanySignupRequest,
  signupCompany,
} from '../../api/auth';
import { signIn } from '../../auth/session';
import { useAuth } from '../../auth/useAuth';
import { resolvePostLoginPath } from '../../routes/postLoginPath';
import {
  type BizAccountValues,
  type BizCompanyValues,
  type BizSignupFieldName,
  BizSignupPage,
  type BizSignupStep,
  type VerifiedCompany,
} from './BizSignupPage';
import {
  hasFieldErrors,
  mapBizNoCheckError,
  mapSignupError,
  normalizeBizRegNo,
  validateAccountValues,
  validateCompanyValues,
} from './bizSignupForm';
import type { FieldErrors } from './formValues';

/**
 * SCR-015 기업 회원가입 연동(ROC-27).
 * 1단계는 형식을 먼저 보고 POST /companies/bizno-check로 가입할 수 있는 번호인지 서버에 확인한다(ROC-245).
 * 확인을 통과해야 2단계로 가고, 2단계에서 POST /companies로 가입한다.
 *
 * 가입에 성공하면 바로 로그인 상태가 되는데, 그래도 완료 단계를 보여 줘야 한다.
 * GuestOnlyGuard 안에 두면 로그인 즉시 역할 홈으로 보내 버리므로, 이 라우트는 가드 밖에 두고 비회원 확인을 여기서 한다.
 */
export function BizSignupContainer() {
  const auth = useAuth();
  const location = useLocation();
  const [step, setStep] = useState<BizSignupStep>('company');
  // 1단계에서 입력한 그대로(하이픈 포함). 1단계로 돌아갈 때 입력칸에 다시 채운다.
  const [companyInput, setCompanyInput] = useState<BizCompanyValues>();
  const [verifiedCompany, setVerifiedCompany] = useState<VerifiedCompany>();
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<BizSignupFieldName>>();
  const [errorMessage, setErrorMessage] = useState<string>();

  const bizNoCheck = useMutation<CompanyBizNoCheckResponse, ApiError, CompanyBizNoCheckRequest>({
    mutationFn: checkCompanyBizNo,
    onSuccess: ({ bizRegNo }, { name }) => {
      showErrors({});
      // 2단계 표시는 서버가 가려 준 번호를 쓴다.
      setVerifiedCompany({ name, maskedBizRegNo: bizRegNo });
      setStep('account');
    },
    onError: (error) => {
      const outcome = mapBizNoCheckError(error);
      setFieldErrors(outcome.fieldErrors);
      setErrorMessage(outcome.errorMessage);
    },
  });

  const mutation = useMutation<CompanyAuthResponse, ApiError, CompanySignupRequest>({
    mutationFn: signupCompany,
    onSuccess: ({ accessToken, company }) => {
      // 세션 변경(useSyncExternalStore)과 이 컴포넌트의 상태 변경은 우선순위가 달라 따로 그려질 수 있다.
      // 완료 단계가 먼저 그려지도록 순서를 고정한다. 아니면 '로그인한 사용자' 분기가 먼저 그려져 역할 홈으로 갈 수 있다.
      flushSync(() => {
        setVerifiedCompany({ name: company.name, maskedBizRegNo: company.maskedBizRegNo });
        setStep('complete');
      });
      signIn({ role: 'company', accessToken, company });
    },
    onError: (error) => {
      const outcome = mapSignupError(error);
      setStep(outcome.step);
      setFieldErrors(outcome.fieldErrors);
      setErrorMessage(outcome.errorMessage);
    },
  });

  if (auth.status === 'loading') return null;
  if (auth.status === 'authenticated' && step !== 'complete') {
    return <Navigate to={resolvePostLoginPath(auth.role, location.state)} replace />;
  }

  function showErrors(errors: FieldErrors<BizSignupFieldName>) {
    setFieldErrors(errors);
    setErrorMessage(undefined);
  }

  function handleSubmitCompany(values: BizCompanyValues) {
    // 요청 중 다시 누르거나 Enter로 보내도 한 번만 보낸다. 입력값(companyInput)도 서버가 확인한 값 그대로 둔다.
    if (bizNoCheck.isPending) return;
    setCompanyInput(values);
    const errors = validateCompanyValues(values);
    if (hasFieldErrors(errors)) {
      showErrors(errors);
      return;
    }
    showErrors({});
    bizNoCheck.mutate({
      name: values.name.trim(),
      bizRegNo: normalizeBizRegNo(values.bizRegNo),
    });
  }

  function handleSubmitAccount(values: BizAccountValues) {
    // 1단계를 거쳐야 2단계가 보이므로 회사 정보가 없을 수 없다. 혹시 없으면 1단계로 돌려보낸다.
    if (!companyInput) {
      setStep('company');
      return;
    }
    const errors = validateAccountValues(values);
    if (hasFieldErrors(errors)) {
      showErrors(errors);
      return;
    }
    showErrors({});
    mutation.mutate({
      name: companyInput.name.trim(),
      bizRegNo: normalizeBizRegNo(companyInput.bizRegNo),
      loginId: values.loginId,
      password: values.password,
      passwordConfirm: values.passwordConfirm,
    });
  }

  function handleBack() {
    showErrors({});
    setStep('company');
  }

  return (
    <BizSignupPage
      step={step}
      companyDefaults={companyInput}
      verifiedCompany={verifiedCompany}
      fieldErrors={fieldErrors}
      errorMessage={errorMessage}
      isSubmitting={bizNoCheck.isPending || mutation.isPending}
      onSubmitCompany={handleSubmitCompany}
      onSubmitAccount={handleSubmitAccount}
      onBack={handleBack}
    />
  );
}
