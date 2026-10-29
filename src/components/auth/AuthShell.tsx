import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ROUTES } from '../../routes/paths';
import { cx, FOCUS_RING } from '../ui/classNames';

export interface AuthShellProps {
  /** 1024px 이상 왼쪽 브랜드 패널(AuthPanelPro·AuthPanelConsumer). */
  panel: ReactNode;
  /** 1024px 미만 상단 브랜드 영역(AuthMobileHeader). */
  mobileHeader: ReactNode;
  /** 오른쪽 위 "← 처음으로" 링크를 보일지(1024px 이상). 운영자 로그인은 Figma에서 숨겼다(201:562 opacity 0). */
  showHomeLink?: boolean;
  /** 폼 영역 내용. 1024px 이상에서는 너비 400 가운데 정렬. */
  children: ReactNode;
  /** 화면 맨 끝에 덧붙이는 요소(Toast 등). */
  overlay?: ReactNode;
  /** 화면 ID(SCR-xxx). data-screen-id로 남긴다. */
  screenId: string;
}

/**
 * 인증 화면(SCR-002·003·014·015·024) 분할 레이아웃.
 * - 1024px 이상: 왼쪽 패널(620) + 오른쪽 폼 영역(남은 너비, 폼 400 가운데). Figma 1440×900 프레임 기준.
 * - 1024px 미만: 상단 브랜드 영역 + 폼(좌우 16). 모바일 390 프레임 기준. 하단 고정 버튼은 각 화면의 AuthStickyCta가 맡는다.
 * 폼 영역 너비가 400보다 좁아지지 않도록 분할 화면은 1024px(패널 620 + 폼 400)부터 쓴다.
 */
export function AuthShell({
  panel,
  mobileHeader,
  showHomeLink = true,
  children,
  overlay,
  screenId,
}: AuthShellProps) {
  return (
    <div
      data-screen-id={screenId}
      className="flex min-h-dvh flex-col bg-surface text-fg lg:flex-row"
    >
      {panel}
      {mobileHeader}
      <main className="flex flex-1 flex-col lg:relative lg:min-w-0 lg:items-center lg:justify-center lg:py-10">
        {showHomeLink && (
          <Link
            to={ROUTES.landing.path}
            className={cx(
              'absolute top-8 right-12 hidden rounded-xs text-body-sm-strong text-sub hover:text-fg lg:block',
              FOCUS_RING,
            )}
          >
            ← 처음으로
          </Link>
        )}
        <div className="flex w-full flex-1 flex-col px-4 lg:w-100 lg:flex-none lg:px-0">
          {children}
        </div>
      </main>
      {overlay}
    </div>
  );
}

/**
 * 1024px 미만에서 화면 아래에 붙는 주요 버튼 영역(Figma "cta (하단 고정)" 189:3409 등: 위 12·아래 20, 간격 8).
 * 1024px 이상에서는 폼 흐름 안의 일반 요소가 된다.
 * 앞 요소와의 최소 간격 28(본문 아래 16 + 버튼 영역 위 12)은 폼 간격 14에 위 여백 14를 더해 맞춘다.
 */
export function AuthStickyCta({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 max-lg:sticky max-lg:bottom-0 max-lg:-mx-4 max-lg:mt-auto max-lg:bg-surface max-lg:px-4 max-lg:pt-3.5 max-lg:pb-5">
      {children}
    </div>
  );
}
