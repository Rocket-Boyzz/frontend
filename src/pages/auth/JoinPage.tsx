import { type FormEvent, useState } from 'react';
import { Link } from 'react-router';
import {
  type AuthBackAction,
  AuthBackControl,
  AuthPanelConsumer,
  AuthShell,
  AuthStickyCta,
  type AuthTip,
  AuthTipList,
} from '../../components/auth';
import {
  ConsumerProfileFields,
  type ProfileRequestError,
  ProfileSaveErrorNotice,
} from '../../components/consumer/ConsumerProfileFields';
import type { AgeGroup, ConsumerProfile, Gender } from '../../components/consumer/consumerProfile';
import { Button, buttonClassName } from '../../components/ui';
import { ROUTES } from '../../routes/paths';

const SCREEN_ID = 'SCR-004';

/** profile=추가 정보 입력(연령대·성별), welcome=가입 완료 환영 */
export type JoinStep = 'profile' | 'welcome';

/** 가입 진행률. SCR-003 소셜 모의 인증이 1단계, 이 화면이 마지막 2단계다(Figma "2 / 2"). */
const JOIN_STEP = { current: 2, total: 2 } as const;

/** back 기본값. AuthShell 오른쪽 위 기본 링크와 같다. */
const HOME_BACK: AuthBackAction = { label: '처음으로', to: ROUTES.landing.path };

export interface JoinPageProps {
  /** 화면 단계. 저장 응답에 따라 바뀌므로 연동(ROC-29)이 정한다. 기본은 추가 정보 입력. */
  step?: JoinStep;
  /** 닉네임. 있으면 제목을 "{닉네임} 님,"으로 시작한다. */
  nickname?: string;
  /**
   * 소셜 제공자에게서 받은 연령대·성별. 있으면 미리 골라 두고, 사용자가 바꿀 수 있다.
   * 받은 값이 5구간 목록에 없으면(isAgeGroup으로 확인) null로 넘겨 직접 고르게 한다.
   * 처음 그릴 때만 읽는다. 값을 바꿔 다시 채우려면 key를 바꿔 다시 그린다.
   */
  initialAgeGroup?: AgeGroup | null;
  initialGender?: Gender | null;
  /** 가입 완료. 연령대·성별을 모두 골랐을 때만 부른다(FR-001). 저장 요청은 ROC-29가 연결한다. */
  onSubmit?: (profile: ConsumerProfile) => void;
  /** 저장 요청 중. 버튼과 타일을 막는다(Figma에 없는 상태). */
  isSubmitting?: boolean;
  /** 저장 실패(서버 오류 message·requestId. 예: PROFILE_REQUIRED). Figma에 없는 상태라 오류 Notice로 보인다. */
  error?: ProfileRequestError;
  /**
   * 데스크톱 오른쪽 위 "← {label}"과 모바일 ←(입력 단계)의 동작. 한 값으로 두 곳을 함께 바꾼다.
   * 페이지 이동이면 { label, to }, 이동 전에 할 일이 있으면(로그아웃 등) { label, onClick }.
   * 기본은 처음으로(/)지만, 로그인한 미완성 소비자는 / → GuestOnlyGuard → /home → /join으로 되돌아와 눌러도 그대로다.
   * 실제 대상(로그아웃 후 처음으로, SCR-003 등)은 연동(ROC-29·30)이 정한다.
   */
  back?: AuthBackAction;
  /**
   * 환영 화면 "장보기 시작하기". 버튼은 홈(/home)으로 가는 링크이고, 누를 때 이 콜백도 부른다.
   * 인증 상태의 profileComplete 갱신 시점을 연동(ROC-29·30)이 정할 수 있게 열어 둔다.
   */
  onStartShopping?: () => void;
}

/**
 * 진행률 숫자("2 / 2", Body/Small Strong·action/primary). 화면 읽기 프로그램에는 문장으로 읽힌다.
 * 막대는 모바일 4px(막대만), 1024px 이상 6px(bg/sunken-2 바탕 위에 채움)이고 장식이다.
 */
function JoinProgressLabel() {
  return (
    <p className="text-body-sm-strong text-primary">
      <span aria-hidden="true">
        {JOIN_STEP.current} / {JOIN_STEP.total}
      </span>
      <span className="sr-only">
        가입 {JOIN_STEP.total}단계 중 {JOIN_STEP.current}단계
      </span>
    </p>
  );
}

/**
 * 모바일 상단(Figma 182:1795): ← 와 진행률, 아래 4px 막대. 상단 브랜드 영역 대신 쓴다.
 * 사이트 머리글(banner)이 아니라 폼 진행 표시라 header 대신 div로 둔다.
 */
function JoinMobileProgress({ back }: { back: AuthBackAction }) {
  return (
    <div className="flex shrink-0 flex-col gap-2 px-4 pt-4 lg:hidden">
      <div className="flex items-center justify-between">
        <AuthBackControl back={back} className="text-fg" />
        <JoinProgressLabel />
      </div>
      <div aria-hidden="true" className="h-1 rounded-hair bg-primary" />
    </div>
  );
}

/** 1024px 이상 폼 위 진행률(Figma 181:1838). */
function JoinDesktopProgress() {
  return (
    <div className="flex flex-col gap-2 max-lg:hidden">
      <div className="flex items-start justify-between">
        <JoinProgressLabel />
        <p className="text-caption text-cap">거의 다 됐어요</p>
      </div>
      <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-xs bg-sunk2">
        {/* 마지막 단계라 막대가 끝까지 찬다(181:1843 너비 400 = 전체). */}
        <div className="h-full w-full rounded-xs bg-primary" />
      </div>
    </div>
  );
}

interface ProfileStepProps {
  nickname?: string;
  ageGroup: AgeGroup | null;
  gender: Gender | null;
  onAgeGroupChange: (ageGroup: AgeGroup) => void;
  onGenderChange: (gender: Gender) => void;
  onSubmit?: (profile: ConsumerProfile) => void;
  isSubmitting: boolean;
  error?: ProfileRequestError;
}

/** 추가 정보 입력: 선택 완료 181:1809, 미선택 181:1871, 모바일 182:1794. */
function ProfileStep({
  nickname,
  ageGroup,
  gender,
  onAgeGroupChange,
  onGenderChange,
  onSubmit,
  isSubmitting,
  error,
}: ProfileStepProps) {
  // 둘 다 골라야 가입이 끝난다(FR-001). Figma 미선택 프레임은 버튼을 비활성으로 둔다.
  const isComplete = ageGroup !== null && gender !== null;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ageGroup || !gender || isSubmitting) return;
    onSubmit?.({ ageGroup, gender });
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className="flex flex-1 flex-col gap-4.5 pt-6 lg:gap-5 lg:pt-0"
    >
      <JoinDesktopProgress />
      <div className="flex flex-col gap-2 max-lg:contents">
        {/* 모바일은 "연령대와 성별을 / 알려 주세요"로 줄을 바꾼다(182:1801). 데스크톱은 한 줄(181:1845). */}
        <h1 className="text-display-title break-keep text-fg">
          {nickname && (
            <>
              {nickname} 님, <br />
            </>
          )}
          연령대와 성별을
          <br className="lg:hidden" /> 알려 주세요
        </h1>
        <p className="text-body-sm text-sub lg:text-body">
          <span className="lg:hidden">비슷한 사람들이 좋아한 신상품을 먼저 보여 드려요.</span>
          <span className="max-lg:hidden">비슷한 사람들이 좋아한 신상품을 먼저 보여 드릴게요.</span>
        </p>
      </div>
      {error && <ProfileSaveErrorNotice error={error} />}
      <ConsumerProfileFields
        ageGroup={ageGroup}
        gender={gender}
        onAgeGroupChange={onAgeGroupChange}
        onGenderChange={onGenderChange}
        disabled={isSubmitting}
      />
      {/* 수집 목적. 모바일(182:1823)은 버튼 위, 데스크톱(181:1870)은 버튼 아래이고 문구도 다르다. */}
      <p className="text-caption text-cap lg:hidden">
        기업은 이름 없이 연령대·성별 통계만 봐요. 마이페이지에서 언제든 바꿀 수 있어요.
      </p>
      {/* 모바일 폼 간격이 18이라 버튼 영역 위 여백을 줄여 앞 요소와 28(본문 아래 16 + 위 12, 182:1794)을 맞춘다. */}
      <AuthStickyCta formGap={18}>
        <Button
          type="submit"
          variant="point"
          className="w-full"
          disabled={!isComplete || isSubmitting}
          aria-busy={isSubmitting}
        >
          가입 완료
        </Button>
      </AuthStickyCta>
      <p className="text-caption text-cap max-lg:hidden">
        왜 필요한가요? 기업이 상품 반응을 연령대·성별로 나눠 보는 데만 쓰여요. 언제든 마이페이지에서
        바꿀 수 있어요.
      </p>
    </form>
  );
}

function welcomeTips(ageGroup: AgeGroup | null): readonly AuthTip[] {
  // 연령대가 없을 때(연동 전 미리보기 등) 문구는 Figma에 없어 정했다.
  const audience = ageGroup ? `${ageGroup}가 좋아할` : '새로 나온';
  return [
    {
      title: '신상품 둘러보기',
      description: `홈에서 ${audience} 신상품부터 보여 드려요.`,
      mobileDescription: `${audience} 신상품부터 보여 드려요`,
    },
    {
      title: '장바구니에 담고 가상 결제',
      mobileTitle: '담고 가상 결제',
      description: '실제로 돈은 나가지 않아요.',
      mobileDescription: '실제로 돈은 나가지 않아요',
    },
    {
      title: '월드컵으로 취향 고르기',
      description: '둘 중 하나만 고르면 돼요.',
      mobileDescription: '둘 중 하나만 고르면 돼요',
    },
  ];
}

interface WelcomeStepProps {
  nickname?: string;
  ageGroup: AgeGroup | null;
  onStartShopping?: () => void;
}

/** 가입 완료 환영: 데스크톱 181:1935, 모바일 182:1827. 처음 할 일 3가지를 안내하고 홈으로 보낸다. */
function WelcomeStep({ nickname, ageGroup, onStartShopping }: WelcomeStepProps) {
  return (
    <div className="flex flex-1 flex-col gap-4 pt-14 lg:gap-5 lg:pt-0">
      <div className="flex flex-col items-center gap-4 text-center lg:gap-2">
        <span
          aria-hidden="true"
          className="flex size-16 items-center justify-center rounded-full bg-ok-tint text-display-title text-ok"
        >
          ✓
        </span>
        {/* 제목이 데스크톱과 모바일에서 다르다. 보이는 쪽만 읽힌다(다른 쪽은 display:none). */}
        <h1 className="text-display-title break-keep text-fg">
          <span className="max-lg:hidden">
            {nickname ? `가입이 끝났어요, ${nickname} 님` : '가입이 끝났어요'}
          </span>
          <span className="lg:hidden">{nickname ? `환영해요, ${nickname} 님!` : '환영해요!'}</span>
        </h1>
        <p className="text-body-sm text-sub lg:text-body">처음이라면 이렇게 시작해 보세요.</p>
      </div>
      <AuthTipList tips={welcomeTips(ageGroup)} className="gap-4 lg:gap-2.5" />
      <AuthStickyCta>
        {/* 화면 흐름도: 가입 후 홈(SCR-005). Figma 버튼 이름 "장보기 시작하기"는 그대로 쓴다. */}
        <Link
          to={ROUTES.consumerHome.path}
          onClick={onStartShopping}
          className={buttonClassName({ variant: 'point', className: 'w-full' })}
        >
          장보기 시작하기
        </Link>
      </AuthStickyCta>
    </div>
  );
}

/**
 * SCR-004 추가 정보 입력 v2와 가입 완료 환영(Figma "Consumer · 온보딩 v2" 183:1744).
 * 연령대·성별을 고르는 화면만 그린다. 저장 요청·서버 오류·인증 상태 갱신은 연동(ROC-29·30)이 props로 넘긴다.
 */
export function JoinPage({
  step = 'profile',
  nickname,
  initialAgeGroup = null,
  initialGender = null,
  onSubmit,
  isSubmitting = false,
  error,
  back = HOME_BACK,
  onStartShopping,
}: JoinPageProps) {
  // 환영 단계의 첫 안내 문구가 고른 연령대를 쓰므로 선택 값은 단계 밖(이 컴포넌트)에 둔다.
  const [ageGroup, setAgeGroup] = useState<AgeGroup | null>(initialAgeGroup);
  const [gender, setGender] = useState<Gender | null>(initialGender);

  if (step === 'welcome') {
    return (
      <AuthShell
        screenId={SCREEN_ID}
        topLink={back}
        panel={
          <AuthPanelConsumer
            title="환영해요!"
            sub="이제 내일의 장에서 신상품을 먼저 만나 보세요."
          />
        }
        mobileHeader={null}
      >
        <WelcomeStep nickname={nickname} ageGroup={ageGroup} onStartShopping={onStartShopping} />
      </AuthShell>
    );
  }

  return (
    <AuthShell
      screenId={SCREEN_ID}
      topLink={back}
      panel={
        <AuthPanelConsumer
          title="마지막 단계예요"
          sub="연령대와 성별은 이름 없이 통계로만 집계돼요. 기업은 개인을 알 수 없어요."
        />
      }
      mobileHeader={<JoinMobileProgress back={back} />}
    >
      <ProfileStep
        nickname={nickname}
        ageGroup={ageGroup}
        gender={gender}
        onAgeGroupChange={setAgeGroup}
        onGenderChange={setGender}
        onSubmit={onSubmit}
        isSubmitting={isSubmitting}
        error={error}
      />
    </AuthShell>
  );
}
