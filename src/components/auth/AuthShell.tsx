import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router';
import { ROUTES } from '../../routes/paths';
import { cx, FOCUS_RING } from '../ui/classNames';
import { Icon } from '../ui/Icon';
import type { AuthBackAction } from './AuthMobileHeader';
import { useAuthZoom } from './useAuthZoom';

/**
 * 오른쪽 위 "← {label}"의 동작. 모바일 ←(AuthBackAction)과 같은 모양이라 한 값으로 두 곳을 함께 바꿀 수 있다.
 * 페이지 이동이면 to(링크), 이동 전에 할 일이 있으면(로그아웃 등) onClick(버튼).
 */
export type AuthTopLink = AuthBackAction;

const HOME_TOP_LINK: AuthTopLink = { label: '처음으로', to: ROUTES.landing.path };

const TOP_LINK_CLASS = cx(
  'absolute top-8 right-12 hidden items-center gap-1 rounded-xs text-body-sm-strong text-sub hover:text-fg lg:inline-flex',
  FOCUS_RING,
);

function TopLink({ action }: { action: AuthTopLink }) {
  const text = (
    <>
      <Icon name="back" size={16} />
      {action.label}
    </>
  );
  if ('to' in action) {
    return (
      <Link to={action.to} className={TOP_LINK_CLASS}>
        {text}
      </Link>
    );
  }
  return (
    <button type="button" onClick={action.onClick} className={TOP_LINK_CLASS}>
      {text}
    </button>
  );
}

export interface AuthShellProps {
  /** 1024px 이상 왼쪽 브랜드 패널(AuthPanelPro·AuthPanelConsumer). */
  panel: ReactNode;
  /** 1024px 미만 상단 브랜드 영역(AuthMobileHeader). */
  mobileHeader: ReactNode;
  /** 오른쪽 위 "← 처음으로" 링크를 보일지(1024px 이상). 운영자 로그인은 Figma에서 숨겼다(201:562 opacity 0). */
  showHomeLink?: boolean;
  /**
   * 오른쪽 위 링크의 이름과 동작. 기본은 "처음으로"(/).
   * 내 정보 수정(SCR-004 199:2126)은 "← 마이페이지"로 마이페이지에 돌아가고, 가입(/join)은 연동 쪽이 이동 대상을 바꾼다.
   */
  topLink?: AuthTopLink;
  /** 폼 영역 내용. 1024px 이상에서는 너비 400 가운데 정렬. */
  children: ReactNode;
  /** 화면 맨 끝에 덧붙이는 요소(Toast 등). */
  overlay?: ReactNode;
  /** 화면 ID(SCR-xxx). data-screen-id로 남긴다. */
  screenId: string;
}

/**
 * 인증 화면(SCR-002·003·014·015·024) 분할 레이아웃. 화면 높이를 꽉 채우고 문서(페이지) 스크롤을 만들지 않는다.
 * - 1024px 이상: 왼쪽 패널(620, 높이 전체) + 오른쪽 폼 영역(남은 너비, 폼 최대 400 가운데). Figma 1440×900 프레임 기준.
 * - 1024px 미만: 상단 브랜드 영역 + 폼(좌우 16). 모바일 390 프레임 기준. 하단 고정 버튼은 각 화면의 AuthStickyCta가 맡는다.
 *
 * 높이가 모자랄 때(낮은 노트북 화면에서 오류가 여러 개인 가입 2단계 등)
 * - 문서는 스크롤되지 않는다(바깥 h-dvh + overflow-hidden).
 * - 스크롤 영역(main)만 안에서 세로로 스크롤된다. 데스크톱 폼은 my-auto로 가운데 정렬해서, 넘치면 위부터 보이고 잘리지 않는다.
 * - 왼쪽 패널은 장식이라 아래가 잘린다(overflow-hidden).
 * - 1024px 미만에서는 상단 브랜드 영역(mobileHeader)도 main 안 맨 위에 두어 폼과 함께 스크롤된다.
 *   가로로 든 휴대폰처럼 낮은 화면에서 고정된 상단이 입력칸 자리를 차지하지 않게 하려는 것이다.
 *   상단 영역은 1024px 이상에서 보이지 않으므로(lg:hidden) 데스크톱 배치는 그대로다.
 * 낮은 데스크톱 화면(높이 811 미만)에서는 화면 전체를 높이에 비례해 축소한다(CSS zoom, useAuthZoom). 안쪽 높이가 811로 유지돼 브라우저를 줄여 본 것과 같고,
 * 높이 811 이상(Figma 900 포함)은 그대로다. zoom 안에서 100dvh는 줄어든 배율을 곱한 값이 아니라 안쪽 단위 그대로라 높이를 100dvh ÷ 배율로 둔다.
 * 미디어 쿼리는 zoom을 반영하지 않으므로 패널의 높이 구간은 높이 컨테이너 쿼리(ch-below-*)로 안쪽 높이를 읽는다.
 * overlay 슬롯(관리자 Toast 등)과 이 쉘 안에 두는 dialog(top layer)도 같은 배율로 함께 줄어든다. 고정 위치 값(bottom 48px 등)도 배율만큼 작아진다.
 * 가로: 문서 스크롤바가 생기지 않으므로 1024px에서도 패널 620 + 폼 영역 404가 그대로 들어간다.
 * 폼 영역에 세로 스크롤바가 생겨 400보다 좁아지면 폼이 그만큼 줄어든다(w-full max-w-100, 가로 넘침 없음).
 */
export function AuthShell({
  panel,
  mobileHeader,
  showHomeLink = true,
  topLink = HOME_TOP_LINK,
  children,
  overlay,
  screenId,
}: AuthShellProps) {
  const zoom = useAuthZoom();
  return (
    <div
      data-screen-id={screenId}
      // 데스크톱(lg 이상)에서만 zoom을 쓴다. 1024px 미만은 배율 변수가 있어도 쓰지 않는다.
      style={zoom === 1 ? undefined : ({ '--auth-zoom': zoom } as CSSProperties)}
      className="flex h-dvh flex-col overflow-hidden bg-surface text-fg lg:h-[calc(100dvh/var(--auth-zoom,1))] lg:flex-row lg:[zoom:var(--auth-zoom,1)]"
    >
      {panel}
      {/*
        데스크톱 위아래 여백 56: Figma는 40이지만, 폼이 넘쳐 위로 붙을 때 오른쪽 위 "처음으로"(위 32 + 높이 20)에 겹치지 않게 늘렸다.
        여백이 위아래 같아 폼이 들어갈 때의 세로 위치(가운데)는 Figma와 같다.
        모바일 scroll-padding-bottom 140: 키보드로 이동한 입력칸이 하단 고정 버튼 영역에 가리지 않게 한다(WCAG 2.4.11).
        버튼 영역이 가장 높은 화면(가입 완료, 버튼 2개: 위 14 + 48 + 8 + 48 + 아래 20 = 138)에 맞췄다.
      */}
      <main className="flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto max-lg:scroll-pb-35 lg:relative lg:min-w-0 lg:items-center lg:py-14">
        {mobileHeader}
        {showHomeLink && <TopLink action={topLink} />}
        <div className="flex w-full flex-1 flex-col px-4 lg:my-auto lg:max-w-100 lg:flex-none lg:px-0">
          {children}
        </div>
      </main>
      {overlay}
    </div>
  );
}

/** 하단 고정 버튼 영역 바로 앞 폼 간격(1024px 미만). 간격별로 버튼 영역 위 여백을 정한다. */
export type AuthStickyCtaFormGap = 14 | 18;

/*
 * 앞 요소와의 최소 간격 28(Figma 본문 아래 16 + 버튼 영역 위 12) = 폼 간격 + 버튼 영역 위 여백.
 * 14: 인증 화면(SCR-002·003·014·015) 폼 간격 14 + 14 / 18: SCR-004 가입 입력(182:1794)·내 정보 수정(199:2247) 폼 간격 18 + 10.
 */
const TOP_PADDING_BY_FORM_GAP: Record<AuthStickyCtaFormGap, string> = {
  14: 'max-lg:pt-3.5',
  18: 'max-lg:pt-2.5',
};

export interface AuthStickyCtaProps {
  /** 이 영역을 담은 폼의 1024px 미만 세로 간격(px). 기본 14. */
  formGap?: AuthStickyCtaFormGap;
  children: ReactNode;
}

/**
 * 1024px 미만에서 화면 아래에 붙는 주요 버튼 영역(Figma "cta (하단 고정)" 189:3409 등: 위 12·아래 20, 간격 8).
 * 폼 영역(main) 스크롤 안에서 아래에 붙는다. 1024px 이상에서는 폼 흐름 안의 일반 요소가 된다.
 * 앞 요소와의 간격이 28이 되도록 폼 간격(formGap)에 맞춰 위 여백을 고른다.
 */
export function AuthStickyCta({ formGap = 14, children }: AuthStickyCtaProps) {
  return (
    <div
      className={cx(
        'flex flex-col gap-2 max-lg:sticky max-lg:bottom-0 max-lg:-mx-4 max-lg:mt-auto max-lg:bg-surface max-lg:px-4 max-lg:pb-5',
        TOP_PADDING_BY_FORM_GAP[formGap],
      )}
    >
      {children}
    </div>
  );
}
