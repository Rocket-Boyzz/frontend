import type { ButtonHTMLAttributes } from 'react';
import { cx, FOCUS_RING } from './classNames';

/** Figma Button(29:26) Style. point=주요 행동, primary=로그인·확정, default=보조. */
export type ButtonVariant = 'point' | 'primary' | 'default';
/** Figma Button Size. lg=L(48px), sm=S(36px). */
export type ButtonSize = 'lg' | 'sm';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

// hover는 Figma에 대응 토큰(action/primary-hover)이 있는 primary에만 둔다.
const VARIANT_CLASS: Record<ButtonVariant, string> = {
  point: 'bg-point text-on-point',
  primary: 'bg-primary text-on-primary enabled:hover:bg-primary-d',
  default: 'border border-line2 bg-surface text-fg2',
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

/**
 * 공통 버튼. 기본 type은 "button"이라 폼 안에서 의도치 않게 제출하지 않는다.
 * className은 바깥 여백·너비 같은 배치용으로만 쓴다(색·크기는 variant·size로 정한다).
 */
export function Button({
  variant = 'default',
  size = 'lg',
  type = 'button',
  className,
  ...buttonProps
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        'inline-flex items-center justify-center gap-1.5 rounded-sm whitespace-nowrap',
        'disabled:cursor-not-allowed disabled:opacity-50',
        FOCUS_RING,
        VARIANT_CLASS[variant],
        SIZE_CLASS[size],
        TEXT_CLASS[variant][size],
        className,
      )}
      {...buttonProps}
    />
  );
}
