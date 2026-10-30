import { useMutation } from '@tanstack/react-query';
import { type RefObject, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { type ApiError, getApiErrorMessage } from '../../api/apiError';
import {
  type ConsumerSignupRequest,
  type ConsumerSignupResponse,
  completeConsumerSignup,
} from '../../api/auth';
import { signIn } from '../../auth/session';
import { clearSignupToken, readSignupToken } from '../../auth/signupToken';
import type { ProfileRequestError } from '../../components/consumer/ConsumerProfileFields';
import { ROUTES } from '../../routes/paths';
import { JOIN_MESSAGES } from './joinMessages';
import { type JoinProfileValues, JoinPage, type JoinStep } from './JoinPage';
import type { SocialLoginErrorState } from './socialLoginMessages';

/** 닉네임 칸에 붙일 서버 오류 코드. */
const NICKNAME_ERROR_CODE = { invalidInput: 'INVALID_INPUT', taken: 'NICKNAME_TAKEN' } as const;
/** 이미 가입된 소셜 계정(409). 다시 로그인하면 기존 계정으로 들어간다. */
const ALREADY_SIGNED_UP_CODE = 'CONFLICT';

type JoinErrorOutcome =
  | { kind: 'relogin'; message: string }
  | { kind: 'nickname'; message: string }
  | { kind: 'screen'; error: ProfileRequestError };

/** 가입 완료 실패를 화면 처리로 나눈다. 검증 순서상 서버는 오류를 하나만 준다. */
function classifyJoinError(error: ApiError): JoinErrorOutcome {
  if (error.status === 401) return { kind: 'relogin', message: JOIN_MESSAGES.signupExpired };
  if (error.status === 409 && error.code === ALREADY_SIGNED_UP_CODE) {
    return { kind: 'relogin', message: getApiErrorMessage(error) };
  }
  if (error.code === NICKNAME_ERROR_CODE.taken) {
    return { kind: 'nickname', message: getApiErrorMessage(error) };
  }
  if (error.code === NICKNAME_ERROR_CODE.invalidInput) {
    const field = error.details?.fields?.find(({ field: name }) => name === 'nickname');
    if (field) return { kind: 'nickname', message: field.reason || getApiErrorMessage(error) };
  }
  return {
    kind: 'screen',
    error: { message: getApiErrorMessage(error), requestId: error.requestId ?? undefined },
  };
}

/**
 * 가입 응답으로 아직 로그인하지 않았으면 로그인 상태로 바꾼다. 한 응답으로 한 번만 한다.
 * 서버는 응답과 함께 refreshToken 쿠키를 이미 줬으므로, 화면을 어떻게 떠나든 앱도 로그인 상태여야 한다.
 * 그렇지 않으면 공용 PC에서 로그아웃된 줄 알고 떠난 뒤 다음 사람이 새로고침으로 그 계정에 로그인된다.
 */
function signInPending(pendingRef: RefObject<ConsumerSignupResponse | null>) {
  const response = pendingRef.current;
  if (!response) return;
  pendingRef.current = null;
  signIn({
    role: 'consumer',
    accessToken: response.accessToken,
    profileComplete: response.profileComplete,
    consumer: response.consumer,
  });
}

/**
 * SCR-004 추가 정보 입력 가입 연동(ROC-29).
 * 닉네임·연령대·성별을 signupToken으로 `PUT /consumers/me/profile`에 보내 계정을 만든다.
 *
 * 성공 응답으로 바로 signIn하지 않고 환영 단계를 먼저 보인다. 로그인 상태(profileComplete)가 되는 순간
 * JoinGuard가 /home으로 보내 환영 화면을 볼 수 없기 때문이다. 세션은 환영 화면을 떠날 때 저장한다:
 * 장보기 시작하기·처음으로를 누를 때, 그리고 브라우저 뒤로 가기·주소 입력 등 다른 방법으로 떠날 때(언마운트 정리).
 * 요청 중에 화면을 떠났으면 응답이 와도 이동·화면 상태는 바꾸지 않고, 성공이면 로그인만 한다.
 * 그 사이 새로고침해도 refreshToken 쿠키가 이미 있어 복원(ROC-30)으로 로그인 상태가 된다.
 */
export function JoinContainer() {
  const navigate = useNavigate();
  const [step, setStep] = useState<JoinStep>('profile');
  const [signedUp, setSignedUp] = useState<ConsumerSignupResponse>();
  const [nicknameError, setNicknameError] = useState<string>();
  const [error, setError] = useState<ProfileRequestError>();
  // 같은 렌더 안에서 두 번 제출해도 요청은 한 번만 보낸다(isPending은 다음 렌더에야 반영된다).
  const isSendingRef = useRef(false);
  // 성공 응답을 받았지만 아직 signIn하지 않은 가입 결과.
  const pendingSignInRef = useRef<ConsumerSignupResponse | null>(null);
  // 응답이 언마운트 뒤에 오면(요청 중 처음으로·뒤로 가기) 이동과 화면 상태 변경을 건너뛴다.
  const isMountedRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      // StrictMode의 가짜 언마운트는 첫 마운트 때만 일어나고 그때는 가입 결과가 없어 아무것도 하지 않는다.
      signInPending(pendingSignInRef);
    };
  }, []);

  /**
   * 다시 소셜 로그인해야 한다. signupToken을 지우고 소비자 로그인으로 보낸다.
   * 가입 진행 상태(consumerSignup)는 여기서 비우지 않는다. 비우면 JoinGuard가 이동보다 먼저 다시 그려져
   * 문구 없이 로그인으로 보낸다. /login에 들어가면 GuestOnlyGuard가 discardConsumerSignup으로 정리한다(ROC-27).
   */
  function sendToLogin(message: string) {
    clearSignupToken();
    const state: SocialLoginErrorState = { socialLoginError: message };
    navigate(ROUTES.consumerLogin.path, { replace: true, state });
  }

  const mutation = useMutation<
    ConsumerSignupResponse,
    ApiError,
    { signupToken: string; body: ConsumerSignupRequest }
  >({
    mutationFn: ({ signupToken, body }) => completeConsumerSignup(signupToken, body),
    // 가입 요청은 다시 보내지 않는다. 결과를 모르는 채로 다시 보내면 계정이 이미 생겨 409가 될 수 있다.
    retry: false,
    onSuccess: (response) => {
      pendingSignInRef.current = response;
      if (!isMountedRef.current) {
        signInPending(pendingSignInRef);
        return;
      }
      setSignedUp(response);
      setStep('welcome');
    },
    onError: (apiError) => {
      isSendingRef.current = false;
      // 이미 다른 화면으로 떠났다. 그 화면에서 /login으로 끌고 가지 않는다.
      if (!isMountedRef.current) return;
      const outcome = classifyJoinError(apiError);
      if (outcome.kind === 'relogin') {
        sendToLogin(outcome.message);
        return;
      }
      if (outcome.kind === 'nickname') {
        setNicknameError(outcome.message);
        return;
      }
      setError(outcome.error);
    },
  });

  function handleSubmit({ nickname, ageGroup, gender }: JoinProfileValues) {
    if (isSendingRef.current) return;
    // 이 화면에 10분 넘게 머물러 이미 만료됐으면 서버에 묻지 않고 401과 같이 처리한다.
    // (가입 진행 중 새로고침하면 복원이 실패해 /login으로 가므로 이 화면에 다시 오지 않는다.)
    const signupToken = readSignupToken();
    if (!signupToken) {
      sendToLogin(JOIN_MESSAGES.signupExpired);
      return;
    }
    isSendingRef.current = true;
    setNicknameError(undefined);
    setError(undefined);
    mutation.mutate({ signupToken, body: { nickname, ageGroup, gender } });
  }

  /** 환영 화면을 떠날 때 로그인 상태로 바꾼다. 그 뒤 이동은 링크나 JoinGuard(/home)가 한다. */
  function finishSignup() {
    signInPending(pendingSignInRef);
  }

  if (step === 'welcome') {
    return (
      <JoinPage
        step="welcome"
        nickname={signedUp?.consumer.nickname}
        // 계정이 이미 생겼으므로 처음으로도 로그인 상태로 마친다. 로그인한 소비자의 처음 화면은 홈이다.
        back={{ label: '처음으로', onClick: finishSignup }}
        onStartShopping={finishSignup}
      />
    );
  }

  // 입력 단계의 처음으로는 기본값(/)을 쓴다. 랜딩의 GuestOnlyGuard가 가입 진행을 지운다(ROC-27).
  return (
    <JoinPage
      step="profile"
      onSubmit={handleSubmit}
      isSubmitting={mutation.isPending}
      error={error}
      nicknameError={nicknameError}
      onNicknameChange={() => setNicknameError(undefined)}
    />
  );
}
