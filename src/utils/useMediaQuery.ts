import { useSyncExternalStore } from 'react';

/**
 * CSS 미디어 쿼리 일치 여부. 창 크기가 바뀌면 다시 그린다.
 * matchMedia가 없는 환경(테스트 DOM)에서는 fallback을 돌려준다.
 */
export function useMediaQuery(query: string, fallback: boolean): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window.matchMedia !== 'function') return () => {};
      const media = window.matchMedia(query);
      media.addEventListener('change', onChange);
      return () => media.removeEventListener('change', onChange);
    },
    () => (typeof window.matchMedia === 'function' ? window.matchMedia(query).matches : fallback),
    () => fallback,
  );
}

/** 데스크톱 레이아웃이 시작하는 너비. Tailwind `xl`(80rem = 1280px)과 같다. */
export const DESKTOP_MEDIA_QUERY = '(min-width: 80rem)';
