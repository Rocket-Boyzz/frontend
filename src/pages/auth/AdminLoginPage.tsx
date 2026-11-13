import { type FormEvent, useId, useState } from 'react';
import { AuthMobileHeader, AuthPanelPro, AuthShell } from '../../components/auth';
import { Button, Notice, TextField, Toast } from '../../components/ui';
import { readFormValues } from './formValues';

const ADMIN_LOGIN_FIELDS = ['loginId', 'password'] as const;

/** Figma SCR-024 로그아웃 후(201:719) Toast 문구. */
export const ADMIN_LOGGED_OUT_MESSAGE = '로그아웃했어요';

/*
 * Toast 위치. Figma 201:661에서 Toast는 오른쪽 폼 영역(왼쪽 패널 620 다음)의 가운데, 아래 48px에 있다.
 * 패널이 없는 좁은 화면에서는 화면 가운데에 띄운다.
 */
const ADMIN_TOAST_PLACEMENT = 'inset-x-4 bottom-12 lg:right-0 lg:left-155';

export interface AdminLoginValues {
  loginId: string;
  password: string;
}

export interface AdminLoginPageProps {
  /** 로그인 제출. 연동(ROC-27)에서 API 호출을 연결한다. */
  onSubmit?: (values: AdminLoginValues) => void;
  /** 요청 중. 로그인 버튼을 막는다(Figma에 없는 상태). */
  isSubmitting?: boolean;
  /**
   * 로그인 실패 문구(서버 오류 message). 값이 있으면 폼 위 오류 Notice를 보이고, 두 입력칸을 모두 오류로 표시해 Notice와 연결한다.
   * Figma(201:592)는 비밀번호 칸만 오류지만, 어느 값이 틀렸는지 알리지 않도록(ADR-010) SCR-014와 같이 두 칸을 함께 표시한다(사용자 결정).
   * 어느 값이 틀렸는지 알리지 않는 문구여야 한다(ADR-010).
   */
  errorMessage?: string;
  /** errorMessage가 이 화면에 들어올 때부터 있던 문구(만료·로그아웃 안내를 이동하며 넘겨받음)면 true. 그 오류는 alert로 끼어들지 않는다(WCAG 4.1.3). */
  isErrorOnArrival?: boolean;
  /** 로그아웃 직후 진입이면 true. "로그아웃했어요" Toast를 띄운다(201:661). 로그아웃 처리는 ROC-30. */
  showLoggedOutToast?: boolean;
}

/**
 * SCR-024 운영자 로그인 v2 정식안(기본 201:534, 로그인 실패 201:592, 로그아웃 후 201:661).
 * 데스크톱 전용 화면(Figma D26)이라 모바일 프레임이 없다. 좁은 화면에서는 상단 브랜드 영역과 폼만 깨지지 않게 보인다.
 * 랜딩에 운영자 진입 경로가 없으므로 "처음으로" 링크를 두지 않는다(Figma 201:562 숨김).
 */
export function AdminLoginPage({
  onSubmit,
  isSubmitting = false,
  errorMessage,
  isErrorOnArrival = false,
  showLoggedOutToast = false,
}: AdminLoginPageProps) {
  const [isToastOpen, setIsToastOpen] = useState(showLoggedOutToast);
  const errorNoticeId = useId();
  const isFailed = Boolean(errorMessage);
  const describedBy = isFailed ? errorNoticeId : undefined;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit?.(readFormValues(event.currentTarget, ADMIN_LOGIN_FIELDS));
  }

  return (
    <AuthShell
      screenId="SCR-024"
      showHomeLink={false}
      panel={
        <AuthPanelPro
          role="operator"
          title={'진열 요청을\n검토하고 승인해요'}
          sub="기업이 최종 확인하고 보낸 상품을 검토해 장보기 진열 여부를 정해요."
        />
      }
      mobileHeader={<AuthMobileHeader tone="pro" roleLabel="운영자" />}
      overlay={
        <Toast
          open={isToastOpen}
          message={ADMIN_LOGGED_OUT_MESSAGE}
          onClose={() => setIsToastOpen(false)}
          placementClassName={ADMIN_TOAST_PLACEMENT}
        />
      }
    >
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5 py-5 lg:py-0">
        <div className="flex flex-col gap-2">
          <h1 className="text-display-title text-fg">운영자 로그인</h1>
          <p className="text-body text-sub">발급받은 운영자 ID와 비밀번호로 로그인해요.</p>
        </div>
        {errorMessage && (
          <Notice tone="error" id={errorNoticeId} announce={!isErrorOnArrival}>
            {errorMessage}
          </Notice>
        )}
        <TextField
          label="운영자 ID"
          name="loginId"
          autoComplete="username"
          isInvalid={isFailed}
          aria-describedby={describedBy}
        />
        <TextField
          label="비밀번호"
          name="password"
          type="password"
          autoComplete="current-password"
          isInvalid={isFailed}
          aria-describedby={describedBy}
        />
        <Button
          type="submit"
          variant="primary"
          aria-disabled={isSubmitting}
          aria-busy={isSubmitting}
          className="w-full"
        >
          로그인
        </Button>
        <p className="text-caption text-cap">기업·소비자 계정으로는 들어올 수 없어요.</p>
      </form>
    </AuthShell>
  );
}
