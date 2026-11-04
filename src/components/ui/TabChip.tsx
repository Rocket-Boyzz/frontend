import type { ButtonHTMLAttributes } from 'react';
import { tabChipClassName } from './tabChipStyles';

export interface TabChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'> {
  /**
   * 고른 칩이면 true. 값을 주면 aria-pressed로 알린다.
   * 고르는 칩이 아니라 다른 화면을 여는 칩(장보기 모바일 '카테고리')은 비워 둔다.
   */
  selected?: boolean;
}

/**
 * Figma Tab Chip(29:53). 높이 36, 좌우 14, radius/pill. 고른 칩은 action/ink 바탕에 굵은 글자.
 * 아이콘을 함께 넣으면 6px 간격으로 놓인다(장보기 모바일 Category Chip 246:2760).
 */
export function TabChip({ selected, className, children, ...buttonProps }: TabChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={tabChipClassName({ selected, className })}
      {...buttonProps}
    >
      {children}
    </button>
  );
}
