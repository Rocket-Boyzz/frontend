/*
 * 이용 방법 3장면이 화면에 들어오면 한 번 저절로 01 → 02 → 03으로 넘어가는 모션(ROC-334, Figma strip 906:6152·모바일 906:6654).
 * 장면 줄은 스냅이 걸린 가로 스크롤 칸이라, 스크롤 위치(scrollLeft)를 직접 움직여 넘긴다.
 * 넘김은 700ms ease-in-out, 02에 1700ms 머문 뒤 03으로 넘어간다. 01에서 처음 넘기기 전까지 기다리는 시간은 Figma에 없는 값(타임라인이 연속 재생이라 구간 시작이 없다)이라 INTRO_HOLD_MS로 정했다.
 */

/** 구역이 보인 뒤 01에서 첫 넘김까지 기다리는 시간(ms). Figma 값 없음. */
export const INTRO_HOLD_MS = 1000;
/** 장면 한 칸을 넘기는 시간(ms). Figma 906:6152 x: 0 → -1032 (0.4133~0.4367 × 30s). */
export const SLIDE_MS = 700;
/** 02에 머무는 시간(ms). Figma 0.4367~0.4933 × 30s. */
export const BETWEEN_HOLD_MS = 1700;

/**
 * CSS cubic-bezier(x1, y1, x2, y2)와 같은 곡선. 시간 진행도(0~1)를 값 진행도(0~1)로 바꾼다.
 * x(t)를 뉴턴 방법으로 풀어 y에 넣는다. CSS 애니메이션이 아니라 스크롤 위치를 직접 움직이는 곳에서 같은 곡선을 쓰려고 직접 구현했다.
 */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): (x: number) => number {
  const coefficient = (a: number, b: number) => ({
    c: 3 * a,
    b: 3 * (b - a) - 3 * a,
    a: 1 - 3 * a - (3 * (b - a) - 3 * a),
  });
  const cx = coefficient(x1, x2);
  const cy = coefficient(y1, y2);
  const sample = (k: { a: number; b: number; c: number }, t: number) =>
    ((k.a * t + k.b) * t + k.c) * t;
  const slopeX = (t: number) => (3 * cx.a * t + 2 * cx.b) * t + cx.c;

  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i += 1) {
      const error = sample(cx, t) - x;
      if (Math.abs(error) < 1e-6) return sample(cy, t);
      const slope = slopeX(t);
      if (Math.abs(slope) < 1e-6) break;
      t -= error / slope;
    }
    // 뉴턴 방법이 풀리지 않으면 이분법으로 찾는다.
    let low = 0;
    let high = 1;
    t = x;
    for (let i = 0; i < 24; i += 1) {
      const value = sample(cx, t);
      if (Math.abs(value - x) < 1e-6) break;
      if (value < x) low = t;
      else high = t;
      t = (low + high) / 2;
    }
    return sample(cy, t);
  };
}

/** CSS ease-in-out(cubic-bezier(0.42, 0, 0.58, 1)). Figma easeInOut. */
const EASE_IN_OUT = cubicBezier(0.42, 0, 0.58, 1);

export interface HowAutoplayOptions {
  /** 장면을 넘기기 시작할 때(진행 표시를 같이 움직이려고 끝이 아니라 시작에) 목표 장면 번호(0부터)를 알린다. */
  onIndexChange: (index: number) => void;
  /** 끝났거나(03에 도착) 멈췄을 때(취소) 한 번 부른다. */
  onFinish: () => void;
}

/**
 * 장면 줄(strip)을 01에서 03까지 한 번 넘기는 모션을 시작하고, 멈추는 함수를 돌려준다.
 * 시작하면 스크롤 스냅을 꺼 두고(스냅이 켜져 있으면 움직이는 중에 가까운 칸으로 끌려간다), 끝나거나 멈추면 되돌린다.
 * 장면 사이 거리를 알 수 없는 환경(레이아웃이 없는 테스트 DOM)에서는 아무것도 하지 않고 바로 끝낸다.
 */
export function playHowSequence(strip: HTMLElement, options: HowAutoplayOptions): () => void {
  const panels = strip.querySelectorAll<HTMLElement>('[data-panel]');
  const step = panels.length > 1 ? panels[1].offsetLeft - panels[0].offsetLeft : 0;
  if (step <= 0) {
    options.onFinish();
    return () => {};
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  let frame: number | undefined;
  let isFinished = false;

  strip.style.scrollSnapType = 'none';

  function finish() {
    if (isFinished) return;
    isFinished = true;
    strip.style.removeProperty('scroll-snap-type');
    options.onFinish();
  }

  function slideTo(index: number, onDone: () => void) {
    const from = strip.scrollLeft;
    const to = index * step;
    let startedAt: number | undefined;
    options.onIndexChange(index);
    const tick = (now: number) => {
      startedAt ??= now;
      const progress = Math.min(1, (now - startedAt) / SLIDE_MS);
      strip.scrollLeft = from + (to - from) * EASE_IN_OUT(progress);
      if (progress < 1) frame = requestAnimationFrame(tick);
      else onDone();
    };
    frame = requestAnimationFrame(tick);
  }

  timer = setTimeout(() => {
    slideTo(1, () => {
      timer = setTimeout(() => slideTo(2, finish), BETWEEN_HOLD_MS);
    });
  }, INTRO_HOLD_MS);

  return () => {
    if (timer !== undefined) clearTimeout(timer);
    if (frame !== undefined) cancelAnimationFrame(frame);
    finish();
  };
}
