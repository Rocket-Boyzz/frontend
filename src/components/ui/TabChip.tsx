import type { ButtonHTMLAttributes } from 'react';
import { cx, FOCUS_RING } from './classNames';

export interface TabChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'> {
  /**
   * 고른 칩이면 true. 값을 주면 aria-pressed로 알린다.
   * 고르는 칩이 아니라 다른 화면을 여는 칩(장보기 모바일 '카테고리')은 비워 둔다.
   */
  selected?: boolean;
}

/*
 * hover는 공통 hover 규칙(README "hover 규칙")을 따른다.
 * 고르지 않은 칩: 흰 바탕 → bg/sunken(규칙 2) / 고른 칩: 색 바탕이라 상태 레이어(state-dim, 규칙 3)
 */
const SELECTED_CLASS = 'bg-ink text-body-sm-strong text-on-ink not-disabled:hover:state-dim';
const UNSELECTED_CLASS =
  'border border-line2 bg-surface text-body-sm text-fg2 not-disabled:hover:bg-sunk';

/**
 * Figma Tab Chip(29:53). 높이 36, 좌우 14, radius/pill. 고른 칩은 action/ink 바탕에 굵은 글자.
 * 아이콘을 함께 넣으면 6px 간격으로 놓인다(장보기 모바일 Category Chip 246:2760).
 */
export function TabChip({ selected, className, children, ...buttonProps }: TabChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cx(
        'inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-pill px-3.5 whitespace-nowrap',
        'disabled:cursor-not-allowed disabled:opacity-50',
        FOCUS_RING,
        selected ? SELECTED_CLASS : UNSELECTED_CLASS,
        className,
      )}
      {...buttonProps}
    >
      {children}
    </button>
  );
}
