import { useId, useState } from 'react';
import { Link } from 'react-router';
import { buttonClassName, Icon, Logo } from '../../components/ui';
import { cx, FOCUS_RING, ICON_BUTTON_CLASS } from '../../components/ui/classNames';
import { ROUTES } from '../../routes/paths';
import {
  ANCHOR_MENU,
  BIZ_ADMIN_PATH,
  BIZ_ENTRY_PATH,
  CONSUMER_HOME_PATH,
} from './onboardingContent';

/** 글자 링크. 글자 줄 높이가 20이라 클릭·포커스 영역을 세로 24 이상으로 늘린다(WCAG 2.2 목표 크기, PublicHeader와 같은 방식). */
const HEADER_LINK = cx('inline-flex min-h-6 items-center rounded-xs whitespace-nowrap', FOCUS_RING);

export interface OnboardingHeaderProps {
  /** 로그인한 기업이면 "로그인"·"시작하기" 대신 "관리자 페이지로" 하나만 보인다(2026-11-14 결정). */
  isCompanySignedIn: boolean;
  /**
   * 세션을 복원하는 중이면 true. "로그인·시작하기"가 먼저 보였다가 "관리자 페이지로"로 바뀌는 깜빡임이 없도록,
   * 이 자리는 같은 크기의 보이지 않는 빈 자리만 둔다. 끝나면 실제 링크로 바뀐다.
   */
  isAuthPending?: boolean;
}

/** 복원 중 오른쪽 자리. 비로그인 헤더(로그인 · 시작하기)와 같은 크기를 차지하지만 보이지 않고 읽히지도 않는다. */
function AccountPlaceholder() {
  return (
    <span aria-hidden="true" className="invisible flex items-center gap-4 xl:gap-5">
      <span className={cx(HEADER_LINK, 'text-body-sm-strong')}>로그인</span>
      <span className="hidden xl:contents">
        <span className={buttonClassName({ variant: 'primary', size: 'sm' })}>시작하기</span>
      </span>
    </span>
  );
}

/**
 * 기업 온보딩 상단(Figma biz-head 906:16159, 모바일 906:16858). 로고 + "비즈니스", 같은 페이지 앵커 메뉴, 소비자 서비스·로그인·시작하기.
 * 모바일은 앵커 메뉴와 소비자 서비스 링크를 메뉴 버튼 뒤로 접는다. 펼친 모습은 Figma에 없어 기존 토큰으로 만들었다.
 */
export function OnboardingHeader({
  isCompanySignedIn,
  isAuthPending = false,
}: OnboardingHeaderProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuId = useId();

  return (
    <header
      className="relative h-14.5 border-b border-line bg-surface xl:h-18 xl:border-b-0"
      onKeyDown={(event) => {
        if (event.key === 'Escape') setIsMenuOpen(false);
      }}
    >
      <div className="mx-auto box-content flex h-full max-w-288 items-center justify-between px-4">
        <div className="flex items-center gap-2 xl:gap-2.5">
          <Link to={ROUTES.bizOnboarding.path} className={cx('flex rounded-xs', FOCUS_RING)}>
            <Logo variant="horizontal" className="h-7.5 w-27.5 xl:h-9 xl:w-33" />
          </Link>
          <span aria-hidden="true" className="hidden h-4 w-px bg-line2 xl:block" />
          <span className="text-body-sm-strong whitespace-nowrap text-fg2 xl:text-body-strong">
            비즈니스
          </span>
        </div>

        <div className="flex items-center gap-4 xl:gap-8">
          <nav aria-label="기업 온보딩 메뉴" className="hidden items-center gap-7 xl:flex">
            {ANCHOR_MENU.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className={cx(HEADER_LINK, 'text-body-sm-strong text-fg2 hover:text-fg')}
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-4 xl:gap-5">
            {/* 링크 자체에 hidden을 걸면 링크 모양의 inline-flex와 겹쳐 숨겨지지 않아, 데스크톱에서만 내용이 되는 span으로 감싼다. */}
            <span className="hidden xl:contents">
              <Link
                to={CONSUMER_HOME_PATH}
                className={cx(HEADER_LINK, 'text-body-sm text-sub hover:text-fg')}
              >
                소비자 서비스
              </Link>
            </span>
            {isAuthPending ? (
              <AccountPlaceholder />
            ) : isCompanySignedIn ? (
              <Link
                to={BIZ_ADMIN_PATH}
                className={buttonClassName({ variant: 'primary', size: 'sm' })}
              >
                관리자 페이지로
              </Link>
            ) : (
              <>
                <Link
                  to={BIZ_ENTRY_PATH}
                  className={cx(HEADER_LINK, 'text-body-sm-strong text-fg hover:text-fg2')}
                >
                  로그인
                </Link>
                <span className="hidden xl:contents">
                  <Link
                    to={BIZ_ENTRY_PATH}
                    className={buttonClassName({ variant: 'primary', size: 'sm' })}
                  >
                    시작하기
                  </Link>
                </span>
              </>
            )}
            <button
              type="button"
              aria-label="메뉴"
              aria-expanded={isMenuOpen}
              aria-controls={menuId}
              onClick={() => setIsMenuOpen((isOpen) => !isOpen)}
              className={cx(ICON_BUTTON_CLASS, 'text-fg xl:hidden')}
            >
              <Icon name="menu" size={16} />
            </button>
          </div>
        </div>
      </div>

      {isMenuOpen && (
        <nav
          id={menuId}
          aria-label="기업 온보딩 메뉴"
          className="absolute inset-x-0 top-full z-10 flex flex-col border-b border-line bg-surface px-4 py-2 xl:hidden"
        >
          {ANCHOR_MENU.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={() => setIsMenuOpen(false)}
              className={cx(HEADER_LINK, 'min-h-11 text-body-sm-strong text-fg2')}
            >
              {item.label}
            </a>
          ))}
          <Link
            to={CONSUMER_HOME_PATH}
            className={cx(HEADER_LINK, 'min-h-11 text-body-sm text-sub')}
          >
            소비자 서비스
          </Link>
        </nav>
      )}
    </header>
  );
}
