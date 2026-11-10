import type { ButtonHTMLAttributes, Ref } from 'react';
import { tabChipClassName, type TabChipTone } from './tabChipStyles';

export interface TabChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'> {
  /**
   * 고른 칩이면 true. 값을 주면 aria-pressed로 알린다.
   * 고르는 칩이 아니라 다른 화면을 여는 칩(장보기 모바일 '카테고리')은 비워 둔다.
   */
  selected?: boolean;
  /** 고른 칩의 색. 기본 ink, 장보기 소분류 패널은 tint(Figma 545:3371). */
  tone?: TabChipTone;
  /** 칩 <button>의 ref. 장보기 선택한 중분류 칩이 패널을 닫을 때 포커스를 돌려받는 데 쓴다. */
  ref?: Ref<HTMLButtonElement>;
}

/**
 * Figma Tab Chip(29:53). 높이 36, 좌우 14, radius/pill. 고른 칩은 action/ink 바탕에 굵은 글자.
 * 아이콘을 함께 넣으면 6px 간격으로 놓인다(장보기 모바일 Category Chip 246:2760).
 * tone="tint"면 고른 칩이 bg/tint 바탕에 action/primary 굵은 글자다(장보기 소분류 패널에서 고른 소분류).
 */
export function TabChip({ selected, tone, className, children, ...buttonProps }: TabChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={tabChipClassName({ selected, tone, className })}
      {...buttonProps}
    >
      {children}
    </button>
  );
}
