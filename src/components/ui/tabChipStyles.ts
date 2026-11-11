import { cx, FOCUS_RING } from './classNames';

/*
 * hover는 공통 hover 규칙(README "hover 규칙")을 따른다.
 * 고르지 않은 칩: 흰 바탕 → bg/sunken(규칙 2) / 고른 칩: 색 바탕이라 상태 레이어(state-dim, 규칙 3)
 */
/** 고른 칩의 색. ink=기본(action/ink 바탕), tint=bg/tint 바탕에 primary-ink 글자(장보기 소분류 패널, Figma 545:3371). */
export type TabChipTone = 'ink' | 'tint';

const SELECTED_CLASS: Record<TabChipTone, string> = {
  ink: 'bg-ink text-body-sm-strong text-on-ink not-disabled:hover:state-dim',
  tint: 'bg-tint text-body-sm-strong text-primary-ink not-disabled:hover:state-dim',
};
const UNSELECTED_CLASS =
  'border border-line2 bg-surface text-body-sm text-fg2 not-disabled:hover:bg-sunk';

export interface TabChipClassNameOptions {
  selected?: boolean;
  /** 고른 칩의 색. 기본은 ink. 고르지 않은 칩에는 영향이 없다. */
  tone?: TabChipTone;
  /** 바깥 여백·너비 같은 배치용 클래스. */
  className?: string;
}

/**
 * TabChip과 같은 모양의 클래스. 페이지 이동처럼 <button> 대신 링크를 써야 할 때 링크에 붙인다
 * (장보기 검색 결과 없음의 분류 바로가기). 링크는 :disabled가 없어 비활성 모양은 만들지 않는다.
 * Figma Tab Chip(29:53): 높이 36, 좌우 14, radius/pill. 아이콘을 함께 넣으면 6px 간격으로 놓인다.
 */
export function tabChipClassName({
  selected,
  tone = 'ink',
  className,
}: TabChipClassNameOptions = {}): string {
  return cx(
    'inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-pill px-3.5 whitespace-nowrap',
    'disabled:cursor-not-allowed disabled:opacity-50',
    FOCUS_RING,
    selected ? SELECTED_CLASS[tone] : UNSELECTED_CLASS,
    className,
  );
}
