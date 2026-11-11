import { useEffect, useEffectEvent, useState, useSyncExternalStore } from 'react';
import type { FocusEvent } from 'react';

/** 자동으로 다음 배너로 넘기는 간격(ROC-278). */
export const BANNER_AUTOPLAY_INTERVAL_MS = 5000;

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function subscribeReducedMotion(onChange: () => void): () => void {
  if (typeof window.matchMedia !== 'function') return () => {};
  const media = window.matchMedia(REDUCED_MOTION_QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

function getReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

interface UseBannerAutoplayOptions {
  /** 자동 넘김이 의미 있는지(배너가 2장 이상). false이면 타이머도 버튼도 없다. */
  enabled: boolean;
  /** 보이는 배너가 바뀌면(자동이든 수동이든) 5초를 새로 세기 위한 값. */
  activeKey: number;
  /** 5초가 지났을 때 다음 배너로 넘긴다. */
  onAdvance: () => void;
}

/**
 * 홈 배너 자동 넘김(WCAG 2.2.2, WAI-ARIA carousel 패턴).
 * - 5초마다 onAdvance를 부른다. 보이는 배너가 바뀌면 5초를 다시 센다.
 * - 마우스를 올리거나 배너 안에 포커스가 있으면 멈추고, 벗어나면 다시 센다.
 * - 사용자가 멈추기 버튼을 누르면 다시 시작을 누를 때까지 멈춘다.
 * - `prefers-reduced-motion: reduce`이면 자동으로 시작하지 않는다(시작 버튼으로는 켤 수 있다).
 * isRotating이 true인 동안(실제로 5초마다 바뀌는 중)에는 순서 알림(aria-live)을 꺼서 5초마다 읽히지 않게 한다.
 */
export function useBannerAutoplay({ enabled, activeKey, onAdvance }: UseBannerAutoplayOptions) {
  const prefersReducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotion,
    () => false,
  );
  // null이면 사용자가 아직 고르지 않은 것이라 동작 줄이기 설정을 따른다.
  const [userStopped, setUserStopped] = useState<boolean | null>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [hasFocus, setHasFocus] = useState(false);

  const isStopped = userStopped ?? prefersReducedMotion;
  const isRotating = enabled && !isStopped && !isHovered && !hasFocus;
  const handleAdvance = useEffectEvent(onAdvance);

  useEffect(() => {
    if (!isRotating) return;
    const timer = window.setTimeout(handleAdvance, BANNER_AUTOPLAY_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [isRotating, activeKey]);

  return {
    /** 사용자가 멈춘 상태(또는 동작 줄이기로 시작하지 않은 상태). 버튼이 "시작"을 보여 줄지 정한다. */
    isStopped,
    /** 지금 실제로 5초마다 넘어가는 중. */
    isRotating,
    toggle: () => setUserStopped(!isStopped),
    /** 배너 영역(section)에 펼쳐 붙인다. */
    containerProps: {
      onMouseEnter: () => setIsHovered(true),
      onMouseLeave: () => setIsHovered(false),
      onFocus: () => setHasFocus(true),
      onBlur: (event: FocusEvent<HTMLElement>) => {
        // 배너 안 다른 요소로 옮겨 가는 것은 포커스가 나간 것이 아니다.
        if (!event.currentTarget.contains(event.relatedTarget)) setHasFocus(false);
      },
    },
  };
}
