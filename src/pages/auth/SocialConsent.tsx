import {
  AuthMobileHeader,
  AuthPanelConsumer,
  AuthShell,
  AuthStickyCta,
  ProviderMark,
  SOCIAL_PROVIDER_META,
  type SocialProvider,
} from '../../components/auth';
import { Button, Icon, Notice } from '../../components/ui';
import { cx, FOCUS_RING } from '../../components/ui/classNames';
import { ROUTES } from '../../routes/paths';

/** 동의 카드에서 바꿀 수 있는 항목. */
export type SocialConsentField = 'nickname' | 'ageRange' | 'gender';

export interface SocialConsentProfile {
  nickname: string;
  /** 화면에 보일 연령대 이름. 제공받지 못했으면 null("제공 안 함"). */
  ageRange: string | null;
  /** 화면에 보일 성별 이름. 제공받지 못했으면 null("제공 안 함"). */
  gender: string | null;
}

export interface SocialConsentProps {
  provider: SocialProvider;
  profile: SocialConsentProfile;
  /**
   * 취소: SCR-002로 돌아간다(화면 흐름도). consent 값을 지우는 것은 연동 쪽이 한다.
   * 모바일 상단 ← 도 같은 동작이다. 연결되지 않았을 때만 ← 가 처음으로(/) 이동한다.
   */
  onCancel?: () => void;
  /** 동의하고 계속하기. 연동(ROC-27·30)에서 가입·로그인 요청을 연결한다. */
  onConsent?: () => void;
  /** 항목 "변경 ›". 모의 인증에서 넘겨줄 값을 바꾸는 방식은 연동 쪽이 정한다. */
  onChangeField?: (field: SocialConsentField) => void;
  /** 요청 중. 동의 버튼을 막는다(Figma에 없는 상태). */
  isSubmitting?: boolean;
  /** 오류(서버 오류 message. 예: 이미 쓰는 닉네임). Figma에 없는 상태라 오류 Notice로 보인다. */
  errorMessage?: string;
}

const NOT_PROVIDED = '제공 안 함';

interface ConsentRow {
  field: SocialConsentField;
  label: string;
  value: string | null;
}

/**
 * SCR-003 소셜 모의 인증 v2(181:1751). 소셜 제공자가 넘겨줄 정보를 동의 카드로 보여 준다.
 * 모바일 프레임이 없어 좁은 화면은 SCR-002 모바일과 같은 상단 브랜드 영역 + 하단 고정 버튼으로 보완했다.
 */
export function SocialConsent({
  provider,
  profile,
  onCancel,
  onConsent,
  onChangeField,
  isSubmitting = false,
  errorMessage,
}: SocialConsentProps) {
  const meta = SOCIAL_PROVIDER_META[provider];
  const rows: readonly ConsentRow[] = [
    { field: 'nickname', label: '닉네임', value: profile.nickname },
    { field: 'ageRange', label: '연령대', value: profile.ageRange },
    { field: 'gender', label: '성별', value: profile.gender },
  ];
  const panelTitle = `${meta.name} 계정으로\n계속해요`;
  const panelSub = `실제 소셜 로그인처럼, ${meta.subject} 넘겨줄 정보를 확인하는 단계예요.`;

  return (
    <AuthShell
      screenId="SCR-003"
      panel={<AuthPanelConsumer title={panelTitle} sub={panelSub} />}
      mobileHeader={
        <AuthMobileHeader
          tone="consumer"
          back={
            onCancel
              ? { label: '취소하고 계정 다시 고르기', onClick: onCancel }
              : { label: '처음으로', to: ROUTES.landing.path }
          }
          title={panelTitle}
          sub={panelSub}
        />
      }
    >
      <div className="flex flex-1 flex-col gap-5 pt-6 lg:pt-0">
        <div className="flex flex-col gap-2">
          <p className="flex items-center gap-2 text-body-sm-strong text-sub">
            <ProviderMark provider={provider} size="md" />
            {meta.name} 로그인 · 모의 인증
          </p>
          <h1 className="text-display-title text-fg">이 정보를 내일의 장에 공유할게요</h1>
        </div>
        {errorMessage && <Notice tone="error">{errorMessage}</Notice>}
        <dl className="flex flex-col rounded-2xl border border-line3 bg-surface px-5 py-2">
          {rows.map((row, index) => (
            <div
              key={row.field}
              className={cx(
                'flex items-center justify-between gap-3 py-3.5',
                index < rows.length - 1 && 'border-b border-line3',
              )}
            >
              <dt className="text-body-sm text-sub">{row.label}</dt>
              <dd className="flex items-center gap-1.5">
                <span
                  className={cx('text-body-strong', row.value === null ? 'text-cap' : 'text-fg')}
                >
                  {row.value ?? NOT_PROVIDED}
                </span>
                <button
                  type="button"
                  aria-label={`${row.label} 변경`}
                  onClick={() => onChangeField?.(row.field)}
                  className={cx(
                    'inline-flex items-center rounded-xs text-caption text-primary hover:text-primary-d',
                    FOCUS_RING,
                  )}
                >
                  변경
                  <Icon name="next" size={16} />
                </button>
              </dd>
            </div>
          ))}
        </dl>
        <Notice>연령대·성별을 받지 못하면 다음 화면에서 한 번만 직접 골라요.</Notice>
        <AuthStickyCta>
          <div className="flex gap-2">
            <Button className="flex-1" onClick={onCancel}>
              취소
            </Button>
            <Button
              variant="point"
              className="flex-1"
              aria-disabled={isSubmitting}
              aria-busy={isSubmitting}
              onClick={onConsent}
            >
              동의하고 계속하기
            </Button>
          </div>
        </AuthStickyCta>
      </div>
    </AuthShell>
  );
}
