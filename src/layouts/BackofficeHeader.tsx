import { Link, NavLink } from 'react-router';
import { Logo } from '../components/ui';
import { cx, FOCUS_RING, NAV_ITEM_CLASS } from '../components/ui/classNames';
import { HeaderLogoutButton } from './HeaderLogoutButton';

export interface BackofficeMenuItem {
  label: string;
  to: string;
}

export interface BackofficeMenu {
  /** 스크린 리더가 읽는 메뉴 이름. 역할별로 구분한다. */
  label: string;
  items: readonly BackofficeMenuItem[];
}

/** 역할 배지 색: ink=기업(action/ink 바탕), err=운영자(status/err 바탕). */
export type RoleBadgeTone = 'ink' | 'err';

const ROLE_BADGE_TONE_CLASS: Record<RoleBadgeTone, string> = {
  ink: 'bg-ink text-on-ink',
  err: 'bg-err text-on-err',
};

interface BackofficeHeaderProps {
  /** 로고를 눌렀을 때 갈 곳. */
  homePath: string;
  /** 역할 배지. 기업 "기업", 운영자 "운영자". */
  role: { label: string; tone: RoleBadgeTone };
  /** 배지 옆에 보일 이름. 데스크톱은 "{이름} 님", 모바일은 이름만 보인다. */
  userName?: string;
  menu: BackofficeMenu;
  /**
   * 모바일 하단 탭이 메뉴를 대신하면 true. 헤더의 메뉴를 1280px 미만에서 숨긴다.
   * false면 모바일에서도 메뉴를 헤더 둘째 줄에 둔다(Figma에 운영자 모바일 프레임이 없어 깨지지 않게만 둔 것).
   */
  hasTabBar?: boolean;
  /** 로그아웃 버튼. 넘기면 역할·이름 오른쪽에 로그아웃 버튼을 둔다(ROC-30). */
  onLogout?: () => void;
}

/**
 * 기업·운영자 상단 영역. 1280px 이상은 Header/Business 30:102·Header/Admin 141:104(1440 기준),
 * 그보다 좁으면 Header/Mobile 48:253(390 기준) 모양이다.
 * 같은 요소(로고·배지·이름·로그아웃·메뉴)를 한 번만 그리고 CSS로 배치를 바꾼다. 그래서 로그아웃 버튼은 항상 하나다.
 * 모바일 헤더에는 로그아웃이 없어(Figma 48:253) 이름 오른쪽에 같은 글자 버튼을 덧붙였다.
 */
export function BackofficeHeader({
  homePath,
  role,
  userName,
  menu,
  hasTabBar = false,
  onLogout,
}: BackofficeHeaderProps) {
  return (
    <header className="border-b border-line bg-surface">
      <p className="bg-strip-bg px-4 py-1.5 text-center text-caption text-strip-fg xl:py-2 xl:text-body-sm">
        <span className="xl:hidden">가상 쇼핑 · 결제·배송은 실제로 없어요</span>
        <span className="max-xl:hidden">
          가상 쇼핑 서비스 · 결제와 배송은 실제로 일어나지 않아요
        </span>
      </p>
      {/*
       * 모바일: 한 줄(로고·서비스 이름 | 배지·이름·로그아웃). 오른쪽 묶음은 basis-0·min-w-0이라 회사명이 길면 이름만 말줄임되고
       * 줄이 바뀌지 않는다(운영자처럼 메뉴가 헤더에 있을 때만 메뉴가 basis-full로 다음 줄에 간다). 데스크톱: util 줄(오른쪽 정렬) 아래 main 줄(로고·메뉴).
       * 데스크톱 main 줄은 위 여백 8px만 있고 아래 여백이 없어, 현재 메뉴의 밑줄이 헤더 아래 테두리에 닿는다.
       */}
      <div className="flex flex-wrap items-center gap-x-2 px-4 py-3 xl:grid xl:grid-cols-[auto_1fr] xl:gap-x-10 xl:px-12 xl:py-0">
        <Link
          to={homePath}
          className={cx(
            // 아래 여백 4px: 메뉴 글자는 밑줄 자리(py-2 + 3px)만큼 위로 떠 있어, 로고 중심을 메뉴 글자 중심에 맞춘다(사용자 디자인 조정, 2026-11-11).
            'rounded-xs max-xl:mr-auto max-xl:shrink-0 xl:row-start-2 xl:mt-2 xl:mb-1 xl:self-center',
            FOCUS_RING,
          )}
        >
          <span className="block max-xl:hidden">
            <Logo variant="horizontal" className="h-9 w-33" />
          </span>
          <span className="flex items-center gap-2 xl:hidden">
            <Logo variant="symbol" alt="" className="size-7" />
            <span className="text-h3 text-fg">내일의 장</span>
          </span>
        </Link>
        <div className="flex min-w-0 items-center justify-end gap-2 max-xl:flex-1 max-xl:basis-0 xl:col-span-2 xl:row-start-1 xl:py-2">
          <span
            className={cx(
              'shrink-0 rounded-xs px-1.5 py-0.5 text-badge',
              ROLE_BADGE_TONE_CLASS[role.tone],
            )}
          >
            {role.label}
          </span>
          {userName && (
            <span className="min-w-0 truncate text-body-sm-strong text-fg">
              {userName}
              <span className="max-xl:hidden"> 님</span>
            </span>
          )}
          {onLogout && <HeaderLogoutButton onLogout={onLogout} />}
        </div>
        <nav
          aria-label={menu.label}
          className={cx(
            'xl:row-start-2 xl:mt-2 xl:self-end',
            hasTabBar ? 'max-xl:hidden' : 'max-xl:mt-2 max-xl:basis-full',
          )}
        >
          <ul className="flex items-end gap-7">
            {menu.items.map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} className={NAV_ITEM_CLASS}>
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
