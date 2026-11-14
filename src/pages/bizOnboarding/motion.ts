import type { CSSProperties } from 'react';

/*
 * 기업 온보딩 모션(ROC-335)을 요소에 거는 도우미. 토큰(--animate-onb-*)은 src/index.css의 @theme에 있다.
 * 클래스는 가장 가까운 Reveal(group/mo)이 armed·play일 때만 애니메이션을 걸고(static이면 걸리지 않아 처음부터 끝 모습),
 * armed 동안에는 재생을 멈춰 시작 모습을 보인다. 동작 줄이기 설정이면 motion-safe: 때문에 어느 단계에서도 걸리지 않는다.
 * Tailwind가 클래스 이름을 소스에서 읽으므로 문자열을 조립하지 않고 통째로 적는다.
 */
const PAUSE_UNTIL_PLAY = 'motion-safe:group-data-[motion=armed]/mo:[animation-play-state:paused]!';

const MOTION_CLASS = {
  rise: 'motion-safe:group-data-[motion]/mo:animate-onb-rise',
  text: 'motion-safe:group-data-[motion]/mo:animate-onb-text',
  pop: 'motion-safe:group-data-[motion]/mo:animate-onb-pop',
  marker: 'motion-safe:group-data-[motion]/mo:animate-onb-marker',
  slideX: 'motion-safe:group-data-[motion]/mo:animate-onb-slide-x',
  pill: 'motion-safe:group-data-[motion]/mo:animate-onb-pill',
  pulse: 'motion-safe:group-data-[motion]/mo:animate-onb-pulse',
  barH: 'motion-safe:group-data-[motion]/mo:animate-onb-bar-h',
  barW: 'motion-safe:group-data-[motion]/mo:animate-onb-bar-w',
  ticker: 'motion-safe:group-data-[motion]/mo:animate-onb-ticker',
  dot: 'motion-safe:group-data-[motion]/mo:animate-onb-dot',
  throb: 'motion-safe:group-data-[motion]/mo:animate-onb-throb',
} as const;

export type MotionKind = keyof typeof MOTION_CLASS;

export interface MotionOptions {
  /** Reveal이 play가 된 때부터 시작까지 기다리는 시간(ms). */
  delay?: number;
  /** 토큰의 기본 길이 대신 쓸 길이. 토큰이 애니메이션 둘(투명도·크기)이면 "250ms, 350ms"처럼 쉼표로 준다. */
  duration?: number | string;
  /** rise·text의 아래쪽 시작 거리(px). */
  y?: number;
  /** slideX의 옆쪽 시작 거리(px). */
  x?: number;
  /** pop·marker의 시작 배율. */
  scale?: number;
  /** text의 시작 흐림(px). */
  blur?: number;
}

export interface MotionProps {
  className: string;
  style: CSSProperties;
}

/** 요소에 붙일 모션 클래스와 style. 클래스는 cx로 다른 클래스와 합치고, style은 그대로 넘긴다. */
export function motion(kind: MotionKind, options: MotionOptions = {}): MotionProps {
  const { delay, duration, y, x, scale, blur } = options;
  const style: Record<string, string> = {};
  if (delay) style.animationDelay = `${delay}ms`;
  if (duration !== undefined) {
    style.animationDuration = typeof duration === 'number' ? `${duration}ms` : duration;
  }
  if (y !== undefined) style['--onb-y'] = `${y}px`;
  if (x !== undefined) style['--onb-x'] = `${x}px`;
  if (scale !== undefined) style['--onb-scale'] = String(scale);
  if (blur !== undefined) style['--onb-blur'] = `${blur}px`;
  return { className: `${MOTION_CLASS[kind]} ${PAUSE_UNTIL_PLAY}`, style };
}

/*
 * 반복 모션(칩 문구 순환·가입 버튼 두근거림)을 멈추는 클래스(WCAG 2.2.2). 이어서 재생하도록 play-state만 바꾼다.
 * - 화면 밖: useInView가 요소에 data-offscreen을 붙인다. 칩처럼 안쪽 요소가 움직이면 칩 바깥 상자가 group/chip이다.
 * - 마우스를 올림: 칩은 첫 화면 예시 영역(group/live) 위에 올리면 멈춘다(칩은 장식이라 포커스를 받는 요소가 없다).
 */
export const PAUSE_WHEN_OFFSCREEN = 'data-offscreen:[animation-play-state:paused]!';
export const PAUSE_WHEN_CHIP_OFFSCREEN =
  'group-data-[offscreen]/chip:[animation-play-state:paused]!';
export const PAUSE_WHEN_VISUAL_HOVERED = 'group-hover/live:[animation-play-state:paused]!';
