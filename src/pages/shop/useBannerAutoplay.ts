import { useEffect, useEffectEvent, useState, useSyncExternalStore } from 'react';
import type { FocusEvent, MouseEvent, PointerEvent } from 'react';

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

/**
 * 키보드로 생긴 포커스인지. 마우스·터치로 버튼을 눌러 생긴 포커스는 브라우저가 `:focus-visible`로 치지 않는다.
 * 그런 포커스까지 멈춤 조건으로 보면 화살표나 멈춤 버튼을 마우스로 누른 뒤 포커스가 남아 계속 멈춰 있게 된다.
 * `:focus-visible`을 모르는 오래된 브라우저(예외가 난다)는 안전하게 키보드 포커스로 본다.
 */
function isKeyboardFocus(target: EventTarget): boolean {
  if (!(target instanceof Element)) return true;
  try {
    return target.matches(':focus-visible');
  } catch {
    return true;
  }
}

interface UseBannerAutoplayOptions {
  /** 자동 넘김이 의미 있는지(배너가 2장 이상). false이면 타이머도 버튼도 없다. */
  enabled: boolean;
  /** 보이는 배너가 바뀌면(자동이든 수동이든) 5초를 새로 세기 위한 값. */
  activeKey: number;
  /** 5초가 지났을 때 다음 배너로 넘긴다. */
  onAdvance: () => void;
  /** 손가락이 배너에 닿아 있는 동안 true(스와이프 중). 닿아 있는 동안은 멈추고, 떼면 5초를 다시 센다. */
  isHeld?: boolean;
}

/**
 * 홈 배너 자동 넘김(WCAG 2.2.2, WAI-ARIA carousel 패턴).
 * - 5초마다 onAdvance를 부른다. 보이는 배너가 바뀌면 5초를 다시 센다.
 * - 마우스 포인터를 올리거나 키보드 포커스가 배너 안에 있으면 멈추고, 벗어나면 다시 센다.
 *   터치·펜은 hover로 치지 않고(터치로 탭하면 hover가 남아 계속 멈추기 때문), 마우스·터치로 생긴 포커스도 멈춤 조건이 아니다.
 * - 손가락이 배너에 닿아 있는 동안(isHeld)도 멈추고, 떼면 5초를 새로 센다.
 * - 사용자가 멈추기 버튼을 누르면 다시 시작을 누를 때까지 멈춘다.
 * - 시작 버튼을 누르는 것은 명시적인 재생이라, 그때 올라 있는 마우스(hover)와 그 버튼의 키보드 포커스는 멈춤 조건에서 뺀다.
 *   마우스가 나갔다 들어오거나 키보드 포커스가 다른 요소로 옮겨 가면 다시 일반 규칙(멈춤)을 따른다.
 * - `prefers-reduced-motion: reduce`이면 자동으로 시작하지 않는다(시작 버튼으로는 켤 수 있다).
 * isRotating이 true인 동안(실제로 5초마다 바뀌는 중)에는 순서 알림(aria-live)을 꺼서 5초마다 읽히지 않게 한다.
 */
export function useBannerAutoplay({
  enabled,
  activeKey,
  onAdvance,
  isHeld = false,
}: UseBannerAutoplayOptions) {
  const prefersReducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotion,
    () => false,
  );
  // null이면 사용자가 아직 고르지 않은 것이라 동작 줄이기 설정을 따른다.
  const [userStopped, setUserStopped] = useState<boolean | null>(null);
  const [isHovered, setIsHovered] = useState(false);
  // 키보드 포커스가 있는 요소. 없으면 null.
  const [focusedElement, setFocusedElement] = useState<EventTarget | null>(null);
  // 사용자가 시작 버튼으로 명시적으로 재생한 버튼. 이 버튼의 포커스·그때의 hover는 멈춤 조건에서 뺀다.
  const [startedBy, setStartedBy] = useState<EventTarget | null>(null);

  const isStopped = userStopped ?? prefersReducedMotion;
  const isHoverPaused = isHovered && startedBy === null;
  const isFocusPaused = focusedElement !== null && focusedElement !== startedBy;
  const isRotating = enabled && !isStopped && !isHoverPaused && !isFocusPaused && !isHeld;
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
    /** 멈추기·시작 버튼의 onClick에 연결한다. 시작이면 그 버튼을 명시적 재생의 기준으로 기억한다. */
    toggle: (event: MouseEvent<HTMLElement>) => {
      if (isStopped) {
        setUserStopped(false);
        setStartedBy(event.currentTarget);
      } else {
        setUserStopped(true);
        setStartedBy(null);
      }
    },
    /** 배너 영역(section)에 펼쳐 붙인다. */
    containerProps: {
      onPointerEnter: (event: PointerEvent<HTMLElement>) => {
        if (event.pointerType !== 'mouse') return;
        setIsHovered(true);
        setStartedBy(null);
      },
      onPointerLeave: (event: PointerEvent<HTMLElement>) => {
        if (event.pointerType !== 'mouse') return;
        setIsHovered(false);
        setStartedBy(null);
      },
      onFocus: (event: FocusEvent<HTMLElement>) => {
        if (!isKeyboardFocus(event.target)) return;
        setFocusedElement(event.target);
        // 키보드 포커스가 시작을 누른 버튼이 아닌 다른 요소로 옮겨 가면 명시적 재생은 끝난다.
        setStartedBy((current) => (current === event.target ? current : null));
      },
      onBlur: (event: FocusEvent<HTMLElement>) => {
        const target = event.target;
        setFocusedElement((current) => (current === target ? null : current));
        // 포커스가 배너 밖으로 나갔다면 명시적 재생도 끝난다(배너 안 다른 요소로 옮겨 간 경우는 그 요소의 onFocus가 정한다).
        if (!event.currentTarget.contains(event.relatedTarget)) setStartedBy(null);
      },
    },
  };
}
