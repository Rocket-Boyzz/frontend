import { type FormEvent, useId } from 'react';
import { Link } from 'react-router';
import {
  AuthLinkCard,
  AuthMobileHeader,
  AuthPanelPro,
  AuthShell,
  AuthStickyCta,
} from '../../components/auth';
import { Button, Icon, TextField } from '../../components/ui';
import { cx, FOCUS_RING } from '../../components/ui/classNames';
import { ROUTES } from '../../routes/paths';
import { readFormValues } from './formValues';

const BIZ_LOGIN_FIELDS = ['loginId', 'password'] as const;

export interface BizLoginValues {
  loginId: string;
  password: string;
}

export interface BizLoginPageProps {
  /** 로그인 제출. 연동(ROC-27)에서 API 호출을 연결한다. */
  onSubmit?: (values: BizLoginValues) => void;
  /** 요청 중. 로그인 버튼을 막는다(Figma에 없는 상태). */
  isSubmitting?: boolean;
  /**
   * 로그인 실패 문구(서버 오류 message). 값이 있으면 두 입력칸을 오류로 표시하고 비밀번호 칸 아래에 문구를 둔다(188:3371).
   * 어느 값이 틀렸는지 알리지 않는 문구여야 한다(ADR-010).
   */
  errorMessage?: string;
}

/** SCR-014 기업 로그인 v2(기본 188:3313, 로그인 실패 188:3371, 모바일 189:3398). */
export function BizLoginPage({ onSubmit, isSubmitting = false, errorMessage }: BizLoginPageProps) {
  const passwordId = useId();
  const errorMessageId = `${passwordId}-message`;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit?.(readFormValues(event.currentTarget, BIZ_LOGIN_FIELDS));
  }

  return (
    <AuthShell
      screenId="SCR-014"
      panel={
        <AuthPanelPro
          role="company"
          title={'출시 전에\n반응부터 확인하세요'}
          sub="아이디어 하나로 상품 페이지를 만들고, 가상 장보기에서 모인 반응으로 출시를 판단해요."
        />
      }
      mobileHeader={
        <AuthMobileHeader
          tone="pro"
          back={{ label: '처음으로', to: ROUTES.landing.path }}
          roleLabel="기업"
          title="기업 로그인"
          isTitleDecorative
          sub="출시 전에 반응부터 확인하세요."
        />
      }
    >
      <form
        noValidate
        onSubmit={handleSubmit}
        className="flex flex-1 flex-col gap-3.5 pt-5 lg:gap-5 lg:pt-0"
      >
        <div className="flex flex-col gap-2 max-lg:contents">
          <h1 className="text-display-title text-fg max-lg:sr-only">기업 로그인</h1>
          <p className="hidden text-body text-sub lg:block">
            가입할 때 만든 아이디와 비밀번호로 로그인해요.
          </p>
        </div>
        <TextField
          label="아이디"
          name="loginId"
          autoComplete="username"
          isInvalid={Boolean(errorMessage)}
          aria-describedby={errorMessage ? errorMessageId : undefined}
        />
        <TextField
          id={passwordId}
          label="비밀번호"
          name="password"
          type="password"
          autoComplete="current-password"
          errorMessage={errorMessage}
        />
        <AuthStickyCta>
          <Button
            type="submit"
            variant="primary"
            aria-disabled={isSubmitting}
            aria-busy={isSubmitting}
            className="w-full"
          >
            로그인
          </Button>
          {/* Figma 189:3429: 문구와 링크 사이 공백 두 칸(whitespace-pre) */}
          <p className="text-center text-body-sm-strong whitespace-pre text-fg2 lg:hidden">
            {'아직 회원이 아니신가요?  '}
            <Link
              to={ROUTES.bizSignup.path}
              className={cx('inline-flex items-center rounded-xs hover:text-fg', FOCUS_RING)}
            >
              기업 회원가입
              <Icon name="next" size={16} />
            </Link>
          </p>
        </AuthStickyCta>
        <AuthLinkCard
          className="max-lg:hidden"
          title="아직 회원이 아니신가요?"
          description="사업자등록번호만 있으면 2단계로 끝나요"
          linkLabel="기업 회원가입"
          to={ROUTES.bizSignup.path}
        />
        <p className="hidden text-caption text-cap lg:block">
          소비자로 쇼핑하려면 ‘처음으로’에서 가상 쇼핑을 시작해 주세요.
        </p>
      </form>
    </AuthShell>
  );
}
