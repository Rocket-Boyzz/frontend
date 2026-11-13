import { type FormEvent, useState } from 'react';
import { Link } from 'react-router';
import { AuthPanelConsumer, AuthShell, AuthStickyCta } from '../../components/auth';
import {
  ConsumerMobileHeader,
  type ConsumerHeaderProps,
} from '../../components/consumer/ConsumerHeader';
import {
  ConsumerProfileFields,
  type ProfileRequestError,
  ProfileSaveErrorNotice,
} from '../../components/consumer/ConsumerProfileFields';
import {
  type AgeGroup,
  type ConsumerProfile,
  type Gender,
  profileSummaryLabel,
} from '../../components/consumer/consumerProfile';
import { LoadErrorNotice } from '../../components/shop/LoadErrorNotice';
import { Button, Icon, Notice, Skeleton, SkeletonGroup } from '../../components/ui';
import { cx, FOCUS_RING } from '../../components/ui/classNames';
import { ROUTES } from '../../routes/paths';

const SCREEN_ID = 'SCR-004';

/** 기존 값 불러오기 실패의 기본 문구. Figma에 없는 상태라 정했다. */
export const DEFAULT_PROFILE_LOAD_ERROR =
  '내 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';

const PURPOSE_NOTE =
  '연령대·성별은 기업이 상품 반응을 나눠 보는 데만 쓰여요. 로그인 정보(소셜 계정)는 여기서 바꿀 수 없어요.';

export interface ProfileEditPageProps {
  /** 닉네임. 있으면 데스크톱 제목을 "{닉네임} 님,"으로 시작한다. */
  nickname?: string;
  /**
   * 지금 저장된 연령대·성별(GET /consumers/me). 불러온 뒤 처음 그릴 때 골라 둔다.
   * 서버 값이 5구간 목록에 없으면(isAgeGroup으로 확인) null로 넘겨 다시 고르게 한다.
   */
  initialAgeGroup?: AgeGroup | null;
  initialGender?: Gender | null;
  /** 기존 값을 불러오는 중(Figma에 없는 상태). */
  isLoading?: boolean;
  /** 기존 값 불러오기 실패(Figma에 없는 상태). 있으면 오류와 다시 시도를 보이고 폼은 그리지 않는다. */
  loadError?: ProfileRequestError;
  onRetry?: () => void;
  /** 저장하기. 연령대·성별을 모두 골랐을 때만 부른다. 저장 요청(PUT /consumers/me/profile)은 ROC-29가 연결한다. */
  onSubmit?: (profile: ConsumerProfile) => void;
  /** 저장 요청 중. 버튼과 타일을 막는다(Figma에 없는 상태). */
  isSubmitting?: boolean;
  /** 저장 실패(서버 오류 message·requestId). Figma에 없는 상태라 오류 Notice로 보인다. */
  saveError?: ProfileRequestError;
  /**
   * 방금 저장한 값(Figma 저장 완료 199:2188). 있으면 성공 안내를 보인다.
   * 사용자가 다시 골라 지금 선택이 이 값과 달라지면 안내를 숨긴다.
   */
  savedProfile?: ConsumerProfile | null;
  /** 1024px 미만 소비자 모바일 헤더(199:2247)의 장바구니·검색 정보와 콜백. */
  header?: ConsumerHeaderProps;
}

function isSameProfile(
  saved: ConsumerProfile,
  ageGroup: AgeGroup | null,
  gender: Gender | null,
): boolean {
  return saved.ageGroup === ageGroup && saved.gender === gender;
}

/**
 * 저장 버튼 영역. 모바일은 화면 아래에 붙는다(199:2270).
 * 모바일 폼 간격이 18이라 버튼 영역 위 여백을 줄여 앞 요소와 28(본문 아래 16 + 위 12)을 맞춘다.
 */
function SaveButton({ disabled, isBusy }: { disabled: boolean; isBusy: boolean }) {
  return (
    <AuthStickyCta formGap={18}>
      <Button
        type="submit"
        variant="point"
        className="w-full"
        aria-disabled={disabled}
        aria-busy={isBusy}
      >
        저장하기
      </Button>
    </AuthStickyCta>
  );
}

/** 수집 목적 안내. 모바일은 버튼 위(199:2269), 데스크톱은 버튼 아래(199:2179). 문구는 같다. */
function PurposeNote({ placement }: { placement: 'mobile' | 'desktop' }) {
  return (
    <p
      className={cx(
        'text-caption text-cap',
        placement === 'mobile' ? 'lg:hidden' : 'max-lg:hidden',
      )}
    >
      {PURPOSE_NOTE}
    </p>
  );
}

interface ProfileEditFormProps {
  initialAgeGroup: AgeGroup | null;
  initialGender: Gender | null;
  onSubmit?: (profile: ConsumerProfile) => void;
  isSubmitting: boolean;
  saveError?: ProfileRequestError;
  savedProfile?: ConsumerProfile | null;
}

/** 기존 값을 불러온 뒤에만 그려, 그 값으로 선택 상태를 시작한다. */
function ProfileEditForm({
  initialAgeGroup,
  initialGender,
  onSubmit,
  isSubmitting,
  saveError,
  savedProfile,
}: ProfileEditFormProps) {
  const [ageGroup, setAgeGroup] = useState<AgeGroup | null>(initialAgeGroup);
  const [gender, setGender] = useState<Gender | null>(initialGender);
  const isComplete = ageGroup !== null && gender !== null;
  // 저장 실패가 없고, 지금 선택이 방금 저장한 값과 같을 때만 저장 완료 안내를 보인다.
  const isSavedNoticeVisible = Boolean(
    !saveError && savedProfile && isSameProfile(savedProfile, ageGroup, gender),
  );

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ageGroup || !gender || isSubmitting) return;
    onSubmit?.({ ageGroup, gender });
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="contents">
      {saveError && <ProfileSaveErrorNotice error={saveError} />}
      {isSavedNoticeVisible && savedProfile && (
        <Notice tone="success">
          저장했어요 · 다음 반응부터 {profileSummaryLabel(savedProfile)}으로 집계돼요.
        </Notice>
      )}
      <ConsumerProfileFields
        ageGroup={ageGroup}
        gender={gender}
        onAgeGroupChange={setAgeGroup}
        onGenderChange={setGender}
        disabled={isSubmitting}
      />
      <PurposeNote placement="mobile" />
      <SaveButton disabled={!isComplete || isSubmitting} isBusy={isSubmitting} />
      <PurposeNote placement="desktop" />
    </form>
  );
}

/** 불러오는 중(Figma에 없음). 묶음 이름과 타일 자리를 실제 크기로 그린다. */
function ProfileFieldsSkeleton() {
  return (
    <SkeletonGroup label="내 정보를 불러오는 중" className="flex flex-col gap-4.5 lg:gap-5">
      {[5, 2].map((count) => (
        <div key={count} className="flex flex-col gap-2 lg:gap-2.5">
          <Skeleton className="h-3.5 w-9" />
          <div
            className={cx(
              'grid gap-x-3 gap-y-2.5 lg:gap-x-2.5',
              count === 5 ? 'grid-cols-3' : 'grid-cols-2',
            )}
          >
            {Array.from({ length: count }, (_, index) => (
              <Skeleton key={index} className="h-13 rounded-xl lg:h-14" />
            ))}
          </div>
        </div>
      ))}
    </SkeletonGroup>
  );
}

/**
 * SCR-004 내 정보 수정(마이페이지에서 진입). Figma 기본 199:2126, 저장 완료 199:2188, 모바일 199:2247.
 * 1024px 이상은 인증 화면과 같은 분할 레이아웃("← 마이페이지"), 모바일은 소비자 모바일 헤더 + 하단 고정 저장 버튼이다.
 * 기존 값 조회·저장 요청·저장 후 이동은 연동(ROC-29)이 props로 넘긴다.
 */
export function ProfileEditPage({
  nickname,
  initialAgeGroup = null,
  initialGender = null,
  isLoading = false,
  loadError,
  onRetry,
  onSubmit,
  isSubmitting = false,
  saveError,
  savedProfile,
  header,
}: ProfileEditPageProps) {
  function renderContent() {
    if (isLoading) {
      return (
        <>
          <ProfileFieldsSkeleton />
          <PurposeNote placement="mobile" />
          <SaveButton disabled isBusy={false} />
          <PurposeNote placement="desktop" />
        </>
      );
    }
    if (loadError) {
      return (
        <LoadErrorNotice
          error={{ ...loadError, message: loadError.message || DEFAULT_PROFILE_LOAD_ERROR }}
          onRetry={onRetry}
        />
      );
    }
    return (
      <ProfileEditForm
        initialAgeGroup={initialAgeGroup}
        initialGender={initialGender}
        onSubmit={onSubmit}
        isSubmitting={isSubmitting}
        saveError={saveError}
        savedProfile={savedProfile}
      />
    );
  }

  return (
    <AuthShell
      screenId={SCREEN_ID}
      panel={
        <AuthPanelConsumer
          title="내 정보 수정"
          sub="연령대와 성별은 이름 없이 통계로만 집계돼요. 기업은 개인을 알 수 없어요."
        />
      }
      topLink={{ label: '마이페이지', to: ROUTES.myPage.path }}
      mobileHeader={
        // 스크롤 영역 안 flex 항목이라 내용 높이보다 줄어들지 않게 shrink-0을 둔다.
        <div className="shrink-0 lg:hidden">
          <ConsumerMobileHeader {...header} />
        </div>
      }
    >
      <div className="flex flex-1 flex-col gap-4.5 pt-6 lg:gap-5 lg:pt-0">
        {/* 모바일 "← 마이페이지"(199:2816, Body/Small·text/secondary). 데스크톱은 오른쪽 위 링크(AuthShell)를 쓴다. */}
        <Link
          to={ROUTES.myPage.path}
          className={cx(
            'inline-flex items-center gap-1 self-start rounded-xs text-body-sm text-fg2 hover:text-fg lg:hidden',
            FOCUS_RING,
          )}
        >
          <Icon name="back" size={16} />
          마이페이지
        </Link>
        <div className="flex flex-col gap-2 max-lg:contents">
          {/* 제목이 데스크톱(199:2162)과 모바일(199:2254)에서 다르다. 보이는 쪽만 읽힌다. */}
          <h1 className="text-display-title break-keep text-fg">
            <span className="max-lg:hidden">
              {nickname && (
                <>
                  {nickname} 님, <br />
                </>
              )}
              바꿀 정보를 골라 주세요
            </span>
            <span className="lg:hidden">내 정보 수정</span>
          </h1>
          <p className="text-body-sm text-sub lg:text-body">
            바꾼 정보는 다음 반응부터 반영돼요. 지난 반응은 그대로예요.
          </p>
        </div>
        {renderContent()}
      </div>
    </AuthShell>
  );
}
