import { cx, FOCUS_RING, PRESS_CLASS } from './classNames';

/** Figma Button(29:26) Style. point=주요 행동, primary=로그인·확정, default=보조. */
export type ButtonVariant = 'point' | 'primary' | 'default';
/** Figma Button Size. lg=L(48px), sm=S(36px). */
export type ButtonSize = 'lg' | 'sm';

/*
 * hover는 공통 hover 규칙(README "hover 규칙")을 따른다. 비활성 버튼에는 걸지 않는다.
 * - disabled 속성(:disabled)과, 포커스는 남기고 누를 수 없음만 알리는 aria-disabled="true" 모두 비활성으로 본다.
 * primary: Figma action/primary-hover 토큰 / default: 흰 바탕 → bg/sunken / point: 상태 레이어(state-dim)
 * <a>에는 :disabled가 없으므로 링크 모양 버튼은 aria-disabled로만 비활성 모양이 된다.
 */
const VARIANT_CLASS: Record<ButtonVariant, string> = {
  point: 'bg-point text-on-point not-disabled:not-aria-disabled:hover:state-dim',
  primary: 'bg-primary text-on-primary not-disabled:not-aria-disabled:hover:bg-primary-d',
  default: 'border border-line2 bg-surface text-fg2 not-disabled:not-aria-disabled:hover:bg-sunk',
};

const SIZE_CLASS: Record<ButtonSize, string> = {
  lg: 'h-12 px-5',
  sm: 'h-9 px-3.5',
};

// Figma: point·primary는 Bold(Heading/Panel, Body/Small Strong), default는 Regular(Body/Large, Body/Small).
const TEXT_CLASS: Record<ButtonVariant, Record<ButtonSize, string>> = {
  point: { lg: 'text-panel', sm: 'text-body-sm-strong' },
  primary: { lg: 'text-panel', sm: 'text-body-sm-strong' },
  default: { lg: 'text-body-lg', sm: 'text-body-sm' },
};

export interface ButtonClassNameOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** 바깥 여백·너비 같은 배치용 클래스. */
  className?: string;
}

/**
 * Button과 같은 모양의 클래스. 페이지 이동처럼 <button> 대신 링크를 써야 할 때 링크에 붙인다.
 * 예: <Link to="/home" className={buttonClassName({ variant: 'point' })}>홈으로 돌아가기</Link>
 */
export function buttonClassName({
  variant = 'default',
  size = 'lg',
  className,
}: ButtonClassNameOptions = {}): string {
  return cx(
    'inline-flex items-center justify-center gap-1.5 rounded-sm whitespace-nowrap',
    PRESS_CLASS,
    // Figma Disabled: 50% 투명. aria-disabled도 같은 모양이다.
    'disabled:cursor-not-allowed disabled:opacity-50',
    'aria-disabled:cursor-not-allowed aria-disabled:opacity-50',
    FOCUS_RING,
    VARIANT_CLASS[variant],
    SIZE_CLASS[size],
    TEXT_CLASS[variant][size],
    className,
  );
}
