import { useSyncExternalStore } from 'react';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function getMediaQuery(): MediaQueryList | null {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return null;
  return window.matchMedia(REDUCED_MOTION_QUERY);
}

function subscribe(onChange: () => void): () => void {
  const media = getMediaQuery();
  if (!media) return () => {};
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

function getSnapshot(): boolean {
  return getMediaQuery()?.matches ?? false;
}

/**
 * 동작 줄이기(prefers-reduced-motion: reduce) 설정 여부. 설정을 바꾸면 다시 그린다.
 * CSS 애니메이션은 motion-reduce 변형으로 끄고, 이 값은 스크립트로 움직이는 부분(지도 트럭, 장면 전환 겹침)에 쓴다.
 * matchMedia가 없는 환경(jsdom)에서는 false다.
 */
export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
