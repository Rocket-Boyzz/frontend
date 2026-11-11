import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Icon, Logo } from '../ui';
import { cx, FOCUS_RING } from '../ui/classNames';

export type AuthMobileTone = 'consumer' | 'pro';

/** 왼쪽 위 ← 의 동작. 페이지 이동이면 to, 같은 화면 안 단계 이동이면 onClick. */
export type AuthBackAction = { label: string; to: string } | { label: string; onClick: () => void };

export interface AuthMobileHeaderProps {
  tone: AuthMobileTone;
  back?: AuthBackAction;
  /** 오른쪽 위 역할 칩(pro). */
  roleLabel?: string;
  /** 큰 제목(Display/Title). 화면의 h1은 폼 쪽에 있으므로 여기서는 문단으로 그린다. 줄바꿈은 \n. */
  title?: string;
  sub?: string;
  /**
   * 제목이 폼의 h1과 같은 글이면 true. 화면 읽기 프로그램이 같은 제목을 두 번 읽지 않도록 숨긴다(aria-hidden).
   * 모바일에서 h1은 화면 읽기 전용(sr-only)으로 폼에 남아 있다.
   */
  isTitleDecorative?: boolean;
  /** 오른쪽에 겹쳐 그리는 장식(소비자 스티커 등). */
  decoration?: ReactNode;
}

interface ToneStyle {
  box: string;
  arrow: string;
  plate: string;
  logo: string;
  title: string;
  sub: string;
}

/*
 * 모바일 390 상단 브랜드 영역. 데스크톱 왼쪽 패널과 같은 톤(Figma D29).
 * consumer: SCR-002 모바일 brand(182:1770) / pro: SCR-014·015 모바일 brand(189:3399 등)
 */
const TONE_STYLE: Record<AuthMobileTone, ToneStyle> = {
  consumer: {
    box: 'gap-3.5 bg-tint pb-7',
    arrow: 'text-fg',
    plate: 'rounded-illust p-2',
    logo: 'size-10',
    title: 'text-fg',
    sub: 'text-body-sm text-fg2',
  },
  pro: {
    box: 'gap-3 bg-ink pb-6',
    arrow: 'text-on-ink',
    plate: 'rounded-xl p-1.5',
    logo: 'size-9',
    title: 'text-on-ink',
    sub: 'text-body-sm text-hero-sub',
  },
};

/**
 * 모바일 상단 왼쪽 ← (Heading/H3 18px 글자 화살표). 상단 브랜드 영역이 없는 화면(SCR-004 진행률 상단 182:1795)도 같은 모양으로 쓴다.
 * className에는 글자색을 넣는다.
 */
export function AuthBackControl({ back, className }: { back: AuthBackAction; className: string }) {
  // Figma는 18px 글자 화살표(←)다. 누르기 쉽도록 보이는 크기는 그대로 두고 눌리는 영역만 넓힌다(-m-2 p-2).
  const controlClass = cx('-m-2 inline-flex rounded-sm p-2', FOCUS_RING, className);
  const arrow = <Icon name="back" size={16} />;

  if ('to' in back) {
    return (
      <Link to={back.to} aria-label={back.label} className={controlClass}>
        {arrow}
      </Link>
    );
  }
  return (
    <button type="button" aria-label={back.label} onClick={back.onClick} className={controlClass}>
      {arrow}
    </button>
  );
}

/** 1024px 미만에서 왼쪽 패널 대신 보이는 상단 브랜드 영역. */
export function AuthMobileHeader({
  tone,
  back,
  roleLabel,
  title,
  sub,
  isTitleDecorative = false,
  decoration,
}: AuthMobileHeaderProps) {
  const style = TONE_STYLE[tone];

  return (
    // AuthShell의 스크롤 영역(main) 맨 위에서 폼과 함께 스크롤된다. 스크롤 영역 안의 flex 항목이라 내용 높이보다 줄어들지 않게 shrink-0을 둔다.
    <header
      className={cx(
        'relative flex shrink-0 flex-col overflow-hidden px-5 pt-5 lg:hidden',
        style.box,
      )}
    >
      {(back || roleLabel) && (
        <div className="flex min-h-6.25 items-center justify-between">
          {back ? <AuthBackControl back={back} className={style.arrow} /> : <span />}
          {roleLabel && (
            <span className="rounded-full border border-on-ink/40 px-2.5 py-0.75 text-badge text-on-ink">
              {roleLabel}
            </span>
          )}
        </div>
      )}
      <span className={cx('flex self-start bg-surface', style.plate)}>
        <Logo variant="symbol" alt="" className={style.logo} />
      </span>
      {title && (
        <p
          aria-hidden={isTitleDecorative || undefined}
          className={cx('text-display-title whitespace-pre-line', style.title)}
        >
          {title}
        </p>
      )}
      {sub && <p className={style.sub}>{sub}</p>}
      {decoration}
    </header>
  );
}
