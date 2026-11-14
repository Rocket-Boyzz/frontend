import { useEffect, useRef, useState } from 'react';
import { canAnimate } from '../../components/ui/exitPresenceContext';
import type { MotionState } from './revealContext';

/** 요소가 이만큼 보이면 들어온 것으로 본다(0~1). */
const REVEAL_THRESHOLD = 0.15;

function canReveal(): boolean {
  return canAnimate() && typeof IntersectionObserver !== 'undefined';
}

/**
 * 요소가 화면에 처음 들어올 때 한 번만 'play'로 바꾼다(ROC-335).
 * 모션을 쓸 수 없으면(동작 줄이기·jsdom) 처음부터 끝까지 'static'이라 모든 모션이 꺼진다.
 * 처음 렌더에서 곧바로 'armed'로 시작해 시작 모습이 한 번도 깜빡이지 않는다.
 */
export function useRevealOnce<T extends Element>() {
  const ref = useRef<T>(null);
  const [state, setState] = useState<MotionState>(() => (canReveal() ? 'armed' : 'static'));

  useEffect(() => {
    const element = ref.current;
    if (state !== 'armed' || !element) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        setState('play');
        observer.disconnect();
      },
      { threshold: REVEAL_THRESHOLD },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [state]);

  return { ref, state };
}
