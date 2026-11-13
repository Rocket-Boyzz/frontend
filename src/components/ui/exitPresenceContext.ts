import { createContext, useContext } from 'react';

/**
 * 퇴장 애니메이션(150ms) 길이. src/index.css의 --animate-pop-out·--animate-dim-out과 같은 값이다(ROC-277).
 * 퇴장 요소를 이 시간만큼 더 그렸다가 뺀다. animationend가 아니라 타이머로 정하는 이유는
 * 요소가 숨겨져 있거나(탭이 가려짐) 애니메이션이 꺼져 있어도 반드시 빠지게 하려는 것이다.
 */
export const EXIT_DURATION_MS = 150;

/** 동작 줄이기 설정이면 false. matchMedia가 없는 환경(jsdom)은 애니메이션이 없는 것으로 본다. */
export function canAnimate(): boolean {
  if (typeof window.matchMedia !== 'function') return false;
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** ExitPresence 안에서 지금 퇴장 중인지. 밖에서 쓰면 false다. */
export const ExitPresenceContext = createContext(false);

export function useIsExiting(): boolean {
  return useContext(ExitPresenceContext);
}
