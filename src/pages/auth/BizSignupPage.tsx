import type { FormEvent, ReactNode } from 'react';
import { Link } from 'react-router';
import {
  type AuthBackAction,
  AuthLinkCard,
  AuthMobileHeader,
  AuthPanelPro,
  AuthShell,
  AuthStickyCta,
} from '../../components/auth';
import { Button, buttonClassName, Notice, TextField } from '../../components/ui';
import { cx } from '../../components/ui/classNames';
import { ROUTES } from '../../routes/paths';
import { type FieldErrors, readFormValues } from './formValues';

/** company=1단계 회사 정보, account=2단계 로그인 계정, complete=가입 완료 */
export type BizSignupStep = 'company' | 'account' | 'complete';

const COMPANY_FIELDS = ['name', 'bizRegNo'] as const;
const ACCOUNT_FIELDS = ['loginId', 'password', 'passwordConfirm'] as const;

export type BizCompanyValues = Record<(typeof COMPANY_FIELDS)[number], string>;
export type BizAccountValues = Record<(typeof ACCOUNT_FIELDS)[number], string>;
export type BizSignupFieldName = keyof BizCompanyValues | keyof BizAccountValues;

/**
 * 1단계 제출 버튼 이름. 정합성 결정 D-08의 '사업자등록번호 확인'으로 확정했다(사용자 결정).
 * Figma(188:3429·189:3430)의 "번호 확인하고 다음"과 다르다.
 */
export const COMPANY_STEP_SUBMIT_LABEL = '사업자등록번호 확인';

const MASKED_NUMBER_NOTE =
  '사업자등록번호는 중복 가입 확인에만 쓰고, 가린 번호(123-45-*****)로 보관해요.';

export interface VerifiedCompany {
  name: string;
  /** 가린 사업자등록번호(예: 123-45-*****). 원문을 넘기지 않는다(ADR-010). */
  maskedBizRegNo: string;
}

export interface BizSignupPageProps {
  step?: BizSignupStep;
  /** 1단계 입력칸 처음 값. 2단계에서 이전으로 돌아왔을 때 다시 채운다. */
  companyDefaults?: Partial<BizCompanyValues>;
  /** 번호 확인을 마친 회사. 2단계 확인 표시와 가입 완료 제목에 쓴다. */
  verifiedCompany?: VerifiedCompany;
  /** 필드별 오류(서버 details.fields의 message). 예: bizRegNo 중복(188:3493). */
  fieldErrors?: FieldErrors<BizSignupFieldName>;
  /** 필드에 속하지 않는 오류(서버 오류 message). Figma에 없는 상태라 폼 위 오류 Notice로 보인다. */
  errorMessage?: string;
  /** 요청 중. 제출 버튼을 막는다(Figma에 없는 상태). */
  isSubmitting?: boolean;
  /** 1단계 제출(번호 형식·중복 확인). 연동(ROC-27)에서 API 호출을 연결한다. */
  onSubmitCompany?: (values: BizCompanyValues) => void;
  /** 2단계 제출(가입). 연동(ROC-27)에서 API 호출을 연결한다. */
  onSubmitAccount?: (values: BizAccountValues) => void;
  /** 2단계 "이전". 1단계로 돌아가는 상태 변경은 연동 쪽이 한다. */
  onBack?: () => void;
}

const PANEL_SIGNUP_TITLE = '2단계면\n가입이 끝나요';
const PANEL_SIGNUP_SUB = '회사 정보를 확인하고 로그인 계정을 만들면 바로 상품을 만들 수 있어요.';
const HOME_BACK: AuthBackAction = { label: '처음으로', to: ROUTES.landing.path };

interface StepProgressProps {
  current: 1 | 2;
  label: string;
}

/** 진행률(188:3460): "1 / 2" + 단계 이름 + 막대. 막대 높이·모서리는 데스크톱 6·3, 모바일 4·2. */
function StepProgress({ current, label }: StepProgressProps) {
  return (
    <div className="flex flex-col gap-1.5 lg:gap-2">
      <div className="flex items-start justify-between">
        <p className="text-body-sm-strong text-primary">{current} / 2</p>
        <p className="text-caption text-cap">{label}</p>
      </div>
      <div
        role="progressbar"
        aria-label="가입 진행률"
        aria-valuemin={0}
        aria-valuemax={2}
        aria-valuenow={current}
        aria-valuetext={`2단계 중 ${current}단계, ${label}`}
        className="h-1 overflow-hidden rounded-hair bg-sunk2 lg:h-1.5 lg:rounded-xs"
      >
        <div
          className={cx(
            'h-full rounded-hair bg-primary lg:rounded-xs',
            current === 1 ? 'w-1/2' : 'w-full',
          )}
        />
      </div>
    </div>
  );
}

interface FormHeadProps {
  title: string;
  description?: string;
}

/** 데스크톱 폼 제목(h1). 모바일은 상단 브랜드 영역에 같은 제목이 보이므로 화면 읽기 프로그램용으로만 남긴다. */
function FormHead({ title, description }: FormHeadProps) {
  return (
    <div className="flex flex-col gap-2 max-lg:contents">
      <h1 className="text-display-title text-fg max-lg:sr-only">{title}</h1>
      {description && <p className="hidden text-body text-sub lg:block">{description}</p>}
    </div>
  );
}

interface CompanyStepProps {
  defaults?: Partial<BizCompanyValues>;
  fieldErrors?: FieldErrors<BizSignupFieldName>;
  errorMessage?: string;
  isSubmitting: boolean;
  onSubmit?: (values: BizCompanyValues) => void;
}

/** 1단계 회사 정보(188:3429), 번호 중복(188:3493), 모바일(189:3430). */
function CompanyStep({
  defaults,
  fieldErrors,
  errorMessage,
  isSubmitting,
  onSubmit,
}: CompanyStepProps) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit?.(readFormValues(event.currentTarget, COMPANY_FIELDS));
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className="flex flex-1 flex-col gap-3.5 pt-5 lg:gap-5 lg:pt-0"
    >
      <StepProgress current={1} label="회사 정보" />
      <FormHead
        title="회사 정보를 입력해 주세요"
        description="사업자등록번호는 형식과 중복 가입 여부만 확인해요."
      />
      {errorMessage && <Notice tone="error">{errorMessage}</Notice>}
      <TextField
        label="회사명"
        name="name"
        required
        autoComplete="organization"
        defaultValue={defaults?.name}
        errorMessage={fieldErrors?.name}
      />
      <TextField
        label="사업자등록번호"
        name="bizRegNo"
        required
        inputMode="numeric"
        autoComplete="off"
        defaultValue={defaults?.bizRegNo}
        // 데스크톱 "숫자 10자리"(188:3429), 모바일 "숫자 10자리 · 형식과 중복 가입 여부만 확인해요"(189:3430).
        // 모바일은 폼 설명 문단이 없어 Figma가 도움말에 합쳐 두었다.
        helperText={
          <>
            숫자 10자리<span className="lg:hidden"> · 형식과 중복 가입 여부만 확인해요</span>
          </>
        }
        errorMessage={fieldErrors?.bizRegNo}
      />
      <AuthStickyCta>
        <Button
          type="submit"
          variant="primary"
          disabled={isSubmitting}
          aria-busy={isSubmitting}
          className="w-full"
        >
          {COMPANY_STEP_SUBMIT_LABEL}
        </Button>
      </AuthStickyCta>
      <AuthLinkCard
        className="max-lg:hidden"
        title="이미 가입했나요?"
        description="가입할 때 만든 아이디로 로그인해요"
        linkLabel="기업 로그인 ›"
        to={ROUTES.bizLogin.path}
      />
      <p className="hidden text-caption text-cap lg:block">{MASKED_NUMBER_NOTE}</p>
    </form>
  );
}

interface AccountStepProps {
  verifiedCompany?: VerifiedCompany;
  fieldErrors?: FieldErrors<BizSignupFieldName>;
  errorMessage?: string;
  isSubmitting: boolean;
  onSubmit?: (values: BizAccountValues) => void;
  onBack?: () => void;
}

/** 2단계 로그인 계정(188:3557), 모바일(195:3877). */
function AccountStep({
  verifiedCompany,
  fieldErrors,
  errorMessage,
  isSubmitting,
  onSubmit,
  onBack,
}: AccountStepProps) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit?.(readFormValues(event.currentTarget, ACCOUNT_FIELDS));
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className="flex flex-1 flex-col gap-3.5 pt-5 lg:gap-5 lg:pt-0"
    >
      <StepProgress current={2} label="로그인 계정" />
      <FormHead title="로그인 계정을 만들어 주세요" />
      {verifiedCompany && (
        <p className="flex items-center gap-2 rounded-tile bg-ok-tint px-3.5 py-3 text-body-sm-strong text-ok">
          <span aria-hidden="true">✓</span>
          <span className="min-w-0 flex-1">
            {verifiedCompany.name} · {verifiedCompany.maskedBizRegNo} 번호 확인 완료
          </span>
        </p>
      )}
      {errorMessage && <Notice tone="error">{errorMessage}</Notice>}
      <TextField
        label="로그인 아이디"
        name="loginId"
        required
        autoComplete="username"
        helperText="영문 소문자·숫자·밑줄 4~20자"
        errorMessage={fieldErrors?.loginId}
      />
      <TextField
        label="비밀번호"
        name="password"
        type="password"
        required
        autoComplete="new-password"
        helperText="8자 이상"
        errorMessage={fieldErrors?.password}
      />
      <TextField
        label="비밀번호 확인"
        name="passwordConfirm"
        type="password"
        required
        autoComplete="new-password"
        errorMessage={fieldErrors?.passwordConfirm}
      />
      {/* 모바일은 안내 문구가 버튼 위(본문 끝)에 있고, 데스크톱은 버튼 아래에 있다. */}
      <p className="text-caption text-cap lg:order-last">{MASKED_NUMBER_NOTE}</p>
      <AuthStickyCta>
        <div className="flex gap-2">
          {/* 모바일은 "이전" 버튼 대신 상단 ←로 돌아간다(195:3877). */}
          <Button type="button" onClick={onBack} className="flex-1 max-lg:hidden">
            이전
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            className="flex-1"
          >
            가입 완료
          </Button>
        </div>
      </AuthStickyCta>
    </form>
  );
}

interface NextTip {
  title: string;
  /** 데스크톱 설명(188:3666). */
  description: string;
  /** 모바일 설명(189:3477). 짧은 문구. */
  mobileDescription: string;
}

const NEXT_TIPS: readonly NextTip[] = [
  {
    title: '상품 생성 도우미',
    description: '한 줄 아이디어로 분석하고 상품 페이지를 만들어요',
    mobileDescription: '한 줄 아이디어로 상품 페이지 만들기',
  },
  {
    title: '진열 요청 · 운영자 승인',
    description: '승인되면 장보기에 진열돼요',
    mobileDescription: '승인되면 장보기에 진열',
  },
  {
    title: '수요 검증 대시보드',
    description: '조회·가상 구매 반응과 AI 인사이트를 봐요',
    mobileDescription: '반응과 AI 인사이트 확인',
  },
];

/** 가입 완료(188:3629), 모바일(189:3465). */
function CompleteStep() {
  return (
    <div className="flex flex-1 flex-col gap-3.5 pt-5 lg:gap-5 lg:pt-0">
      <div className="flex flex-col items-center gap-2 max-lg:contents">
        <span
          aria-hidden="true"
          className="flex size-16 items-center justify-center rounded-full bg-ok-tint text-display-title text-ok max-lg:hidden"
        >
          ✓
        </span>
        <h1 className="text-display-title text-fg max-lg:sr-only">가입이 끝났어요</h1>
        <p className="hidden text-body text-sub lg:block">
          상품 출시 전 반응 확인은 이렇게 진행돼요.
        </p>
      </div>
      <ol className="flex flex-col gap-3.5 lg:gap-2.5">
        {NEXT_TIPS.map((tip, index) => (
          <li
            key={tip.title}
            className="flex items-center gap-3 rounded-xl border border-line3 bg-surface p-3.5 lg:px-4"
          >
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-tint text-body-sm-strong text-primary">
              {index + 1}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <p className="text-body-strong text-fg">{tip.title}</p>
              <p className="text-caption text-sub">
                <span className="lg:hidden">{tip.mobileDescription}</span>
                <span className="hidden lg:inline">{tip.description}</span>
              </p>
            </div>
          </li>
        ))}
      </ol>
      <AuthStickyCta>
        {/*
          모바일(189:3465)은 [첫 상품 만들기] 위, [관리자 페이지] 아래 세로 배치라 DOM도 이 순서로 둔다.
          데스크톱(188:3629)은 [관리자 페이지][첫 상품 만들기] 가로 배치라 1024px 이상에서만 순서를 뒤집는다.
        */}
        <div className="flex flex-col gap-2 lg:flex-row-reverse">
          <Link
            to={ROUTES.bizCreate.path}
            className={buttonClassName({ variant: 'point', className: 'flex-1' })}
          >
            첫 상품 만들기
          </Link>
          <Link to={ROUTES.bizAdmin.path} className={buttonClassName({ className: 'flex-1' })}>
            관리자 페이지
          </Link>
        </div>
      </AuthStickyCta>
    </div>
  );
}

function renderStep(step: BizSignupStep, props: BizSignupPageProps): ReactNode {
  const isSubmitting = props.isSubmitting ?? false;
  switch (step) {
    case 'company':
      return (
        <CompanyStep
          defaults={props.companyDefaults}
          fieldErrors={props.fieldErrors}
          errorMessage={props.errorMessage}
          isSubmitting={isSubmitting}
          onSubmit={props.onSubmitCompany}
        />
      );
    case 'account':
      return (
        <AccountStep
          verifiedCompany={props.verifiedCompany}
          fieldErrors={props.fieldErrors}
          errorMessage={props.errorMessage}
          isSubmitting={isSubmitting}
          onSubmit={props.onSubmitAccount}
          onBack={props.onBack}
        />
      );
    case 'complete':
      return <CompleteStep />;
  }
}

/**
 * SCR-015 기업 회원가입 v2. 단계(step)는 연동 쪽이 정한다(번호 확인·가입 응답에 따라 바뀌므로).
 * 화면 모양: 1단계 188:3429, 번호 중복 188:3493, 2단계 188:3557, 가입 완료 188:3629, 모바일 189:3430·195:3877·189:3465.
 */
export function BizSignupPage(props: BizSignupPageProps) {
  const { step = 'company', verifiedCompany, onBack } = props;
  const companyName = verifiedCompany?.name;

  const isComplete = step === 'complete';
  const panelTitle = isComplete && companyName ? `환영해요,\n${companyName}` : PANEL_SIGNUP_TITLE;
  const panelSub = isComplete ? '이제 첫 상품을 만들어 볼까요?' : PANEL_SIGNUP_SUB;

  const mobileTitle: Record<BizSignupStep, string> = {
    company: '회사 정보를\n입력해 주세요',
    account: '로그인 계정을\n만들어 주세요',
    complete: companyName ? `환영해요,\n${companyName}` : '가입이 끝났어요',
  };
  // 폼의 h1(모바일에서는 화면 읽기 전용)과 같은 글이면 상단 제목은 두 번 읽지 않게 숨긴다. 환영 문구처럼 다르면 그대로 둔다.
  const isMobileTitleSameAsHeading = !(isComplete && companyName);
  const mobileBack: AuthBackAction =
    step === 'account' && onBack ? { label: '이전 단계로', onClick: onBack } : HOME_BACK;

  return (
    <AuthShell
      screenId="SCR-015"
      panel={<AuthPanelPro role="company" title={panelTitle} sub={panelSub} />}
      mobileHeader={
        <AuthMobileHeader
          tone="pro"
          back={mobileBack}
          roleLabel="기업"
          title={mobileTitle[step]}
          isTitleDecorative={isMobileTitleSameAsHeading}
          sub={isComplete ? '이제 첫 상품을 만들어 볼까요?' : undefined}
        />
      }
    >
      {renderStep(step, props)}
    </AuthShell>
  );
}
