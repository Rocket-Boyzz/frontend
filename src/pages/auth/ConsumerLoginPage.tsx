import { Link } from 'react-router';
import checkIcon from '../../assets/auth/icon-check-10.svg';
import {
  AuthLinkCard,
  AuthMobileHeader,
  AuthPanelConsumer,
  AuthShell,
  SOCIAL_PROVIDERS,
  SocialButton,
  type SocialProvider,
} from '../../components/auth';
import { Icon, Notice } from '../../components/ui';
import { cx, FOCUS_RING, TEXT_LINK_CLASS } from '../../components/ui/classNames';
import { ROUTES } from '../../routes/paths';
import { SocialConsent, type SocialConsentProps } from './SocialConsent';

const PANEL_TITLE = '30초면\n시작해요';

/** SCR-002 모바일 상단 스티커(206:8044·206:8046). 장식. */
function ConsumerMobileStickers() {
  return (
    // 헤더의 flex 간격에 끼지 않도록 겹쳐 그린다(absolute).
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <div className="absolute top-14.5 right-[24.53px] flex h-[42.068px] w-[100.808px] items-center justify-center">
        <span className="flex shrink-0 rotate-6 items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 shadow-sticker-sm">
          <span className="flex size-4.5 items-center justify-center rounded-full bg-ok">
            <img src={checkIcon} alt="" width={10} height={10} />
          </span>
          <span className="text-body-sm-strong whitespace-nowrap text-ink">주문 완료</span>
        </span>
      </div>
      <div className="absolute top-[122.26px] right-[16.23px] flex h-[41.431px] w-[73.772px] items-center justify-center">
        <span className="shrink-0 -rotate-8 rounded-full bg-ink px-3 py-1.5 text-body-sm-strong whitespace-nowrap text-on-ink shadow-sticker-sm">
          결제 0원
        </span>
      </div>
    </div>
  );
}

interface SocialSelectProps {
  onSelectProvider?: (provider: SocialProvider) => void;
  isPending: boolean;
  errorMessage?: string;
  isErrorOnArrival: boolean;
}

/** SCR-002 소셜 계정 선택 본문(181:1724, 모바일 182:1777). */
function SocialSelect({
  onSelectProvider,
  isPending,
  errorMessage,
  isErrorOnArrival,
}: SocialSelectProps) {
  return (
    <div className="flex flex-1 flex-col gap-2.5 pt-6 lg:gap-5 lg:pt-0">
      <div className="flex flex-col gap-2 max-lg:contents">
        <h1 className="text-display-title text-fg max-lg:sr-only">가상 쇼핑 시작하기</h1>
        <p className="hidden text-body text-sub lg:block">자주 쓰는 계정을 골라 주세요.</p>
        <p className="text-body-strong text-fg lg:hidden">자주 쓰는 계정을 골라 주세요</p>
      </div>
      {errorMessage && (
        <Notice tone="error" announce={!isErrorOnArrival}>
          {errorMessage}
        </Notice>
      )}
      <ul className="flex flex-col gap-2.5 max-lg:contents">
        {SOCIAL_PROVIDERS.map((provider) => (
          <li key={provider} className="max-lg:contents">
            <SocialButton
              provider={provider}
              aria-disabled={isPending}
              aria-busy={isPending}
              onClick={() => onSelectProvider?.(provider)}
            />
          </li>
        ))}
      </ul>
      <div aria-hidden="true" className="hidden items-center gap-3 lg:flex">
        <span className="h-px flex-1 bg-line" />
        <span className="text-caption text-cap">또는</span>
        <span className="h-px flex-1 bg-line" />
      </div>
      <AuthLinkCard
        className="max-lg:hidden"
        title="기업 회원이신가요?"
        description="상품을 등록하고 반응을 확인해요"
        linkLabel="기업 로그인"
        to={ROUTES.bizLogin.path}
      />
      {/* 이용약관·개인정보 처리방침은 밑줄 + text/secondary 링크(Figma 181:1750, 182:1791). 한글은 단어 단위로 줄을 바꾼다. */}
      <p className="text-caption break-keep text-cap">
        계속하면{' '}
        <Link to={ROUTES.terms.path} className={TEXT_LINK_CLASS}>
          이용약관
        </Link>
        과{' '}
        <Link to={ROUTES.privacy.path} className={TEXT_LINK_CLASS}>
          개인정보 처리방침
        </Link>
        에 동의하게 돼요.
        <span className="hidden lg:inline">
          {' '}
          실제 소셜 로그인 연결 전에는 다음 화면에서 인증 결과를 흉내 내요.
        </span>
      </p>
      {/*
        모바일 하단 기업 로그인 안내(182:1792): 본문 아래 16 + 위 12 = 28(간격 10 + 18), 아래 24, 가운데.
        공백 두 칸은 Figma 그대로.
      */}
      <p className="mt-auto pt-4.5 pb-6 text-center text-body-sm-strong whitespace-pre text-fg2 lg:hidden">
        {'기업 회원이신가요?  '}
        <Link
          to={ROUTES.bizLogin.path}
          className={cx('inline-flex items-center rounded-xs hover:text-fg', FOCUS_RING)}
        >
          기업 로그인
          <Icon name="next" size={16} />
        </Link>
      </p>
    </div>
  );
}

export interface ConsumerLoginPageProps {
  /** 소셜 계정 선택. 연동(ROC-27·30)에서 모의 인증 요청을 연결하고, 응답을 consent로 넘겨 SCR-003을 띄운다. */
  onSelectProvider?: (provider: SocialProvider) => void;
  /** 소셜 선택 후 요청 중. 소셜 버튼을 막는다(Figma에 없는 상태). */
  isPending?: boolean;
  /** SCR-002 오류(서버 오류 message. 예: 지원하지 않는 제공자, 탈퇴한 계정). Figma에 없는 상태라 오류 Notice로 보인다. */
  errorMessage?: string;
  /**
   * errorMessage가 이 화면에 들어올 때부터 있던 문구(콜백 실패·로그아웃 안내를 이동하며 넘겨받음)면 true.
   * 그 오류는 alert로 끼어들지 않고, 선택 뒤에 생긴 오류만 즉시 알린다(WCAG 4.1.3).
   */
  isErrorOnArrival?: boolean;
  /**
   * 소셜 모의 인증(SCR-003) 내용. 값이 있으면 같은 주소(/login)에서 SCR-003을 그린다.
   * 넘겨줄 정보(닉네임 등)는 모의 인증 응답이 있어야 정해지므로 연동 쪽이 값을 넣는다.
   */
  consent?: SocialConsentProps | null;
}

/**
 * SCR-002 소비자 로그인·회원가입 v2(기본 181:1696, 모바일 182:1769)와 SCR-003 소셜 모의 인증 v2(181:1751).
 * 두 화면은 paths.ts에서 /login 하나로 묶여 있어, consent 값으로 어느 화면을 그릴지 정한다.
 */
export function ConsumerLoginPage({
  onSelectProvider,
  isPending = false,
  errorMessage,
  isErrorOnArrival = false,
  consent,
}: ConsumerLoginPageProps) {
  if (consent) return <SocialConsent {...consent} />;

  return (
    <AuthShell
      screenId="SCR-002"
      panel={
        <AuthPanelConsumer
          title={PANEL_TITLE}
          // 사용자 요청: "시작해요." 다음에서 줄을 바꾼다(Figma 181:1696은 패널 폭에서 저절로 줄바꿈).
          sub={
            '소셜 계정으로 바로 시작해요.\n처음이면 자동으로 가입되고, 이미 가입했다면 로그인돼요.'
          }
        />
      }
      mobileHeader={
        <AuthMobileHeader
          tone="consumer"
          back={{ label: '처음으로', to: ROUTES.landing.path }}
          title="30초면 시작해요"
          sub="처음이면 자동으로 가입되고, 이미 가입했다면 로그인돼요."
          decoration={<ConsumerMobileStickers />}
        />
      }
    >
      <SocialSelect
        onSelectProvider={onSelectProvider}
        isPending={isPending}
        errorMessage={errorMessage}
        isErrorOnArrival={isErrorOnArrival}
      />
    </AuthShell>
  );
}
