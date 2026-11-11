import { useEffect, useRef, useState } from 'react';
import type { MouseEvent, PointerEvent } from 'react';

/** 스와이프로 인정하는 가로 이동 거리(px). 이보다 짧거나 세로 이동이 더 크면 탭·세로 스크롤로 본다. */
export const SWIPE_MIN_DISTANCE_PX = 50;

/**
 * 스와이프로 넘긴 직후 손가락 아래 링크의 클릭을 막는 시간(ms). 브라우저는 보통 이동이 큰 터치에 클릭을 만들지 않지만, 만들더라도 막는다.
 * 클릭이 없으면 이 시간이 지나 풀려서 곧바로 이어지는 키보드 Enter 같은 클릭을 막지 않는다.
 */
const CLICK_BLOCK_MS = 500;

interface UseSwipeOptions {
  /** 스와이프가 의미 있는지(배너가 2장 이상). false이면 아무것도 하지 않는다. */
  enabled: boolean;
  /** 1이면 다음(왼쪽으로 스와이프), -1이면 이전(오른쪽으로 스와이프). */
  onSwipe: (direction: 1 | -1) => void;
}

/**
 * 터치·펜 스와이프(ROC-278). 외부 라이브러리 없이 pointer 이벤트만 쓴다.
 * - 마우스는 무시한다. 데스크톱에서 마우스로 끌어 넘기면 링크 클릭·글자 선택을 방해한다. 펜은 터치와 같은 손가락 입력이라 터치처럼 처리한다.
 * - primary 터치(처음 닿은 손가락) 하나만 본다. 가로 이동이 SWIPE_MIN_DISTANCE_PX 이상이고 세로 이동보다 클 때만 넘긴다.
 * - 세로 스크롤은 막지 않는다. 사용하는 쪽이 `touch-action: pan-y`를 줘야 하고, 그러면 브라우저가 세로 스크롤을 가져갈 때 pointercancel을 보낸다.
 * - 스와이프로 넘긴 경우 손가락 아래 링크가 눌리지 않게 그 한 번의 클릭을 막는다. 짧은 탭은 그대로 링크를 누른다.
 * - isTouching은 손가락이 닿은 동안(pointerdown~up/cancel) true이다. 자동 넘김을 멈추는 데 쓴다. up·cancel이 유실돼도
 *   새 primary 터치(덮어씀)·lostpointercapture·창 blur에서 풀린다.
 */
export function useSwipe({ enabled, onSwipe }: UseSwipeOptions) {
  const [isTouching, setIsTouching] = useState(false);
  const startRef = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const isClickBlockedRef = useRef(false);
  const unblockTimerRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    // pointerup·pointercancel이 유실돼 터치 중 상태가 남는 경우(창이 포커스를 잃는 등)에도 자동 넘김이 영영 멈추지 않게 풀어 준다.
    function resetTouch() {
      startRef.current = null;
      setIsTouching(false);
    }
    window.addEventListener('blur', resetTouch);
    return () => {
      window.removeEventListener('blur', resetTouch);
      window.clearTimeout(unblockTimerRef.current);
    };
  }, []);

  function isFingerInput(event: PointerEvent<HTMLElement>): boolean {
    return enabled && event.pointerType !== 'mouse';
  }

  return {
    isTouching,
    /** 배너 영역(section)에 펼쳐 붙인다. */
    swipeProps: {
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        if (!isFingerInput(event)) return;
        // 두 번째 손가락(primary가 아닌 터치)은 무시한다. 새 primary 터치는 이전 시작점을 덮어쓴다 —
        // 앞 터치의 pointerup·pointercancel이 유실돼도(시작점이 남아도) 새 터치가 무시되지 않는다.
        if (!event.isPrimary) return;
        // 새로 닿으면 이전 스와이프의 클릭 막음은 끝난다.
        isClickBlockedRef.current = false;
        window.clearTimeout(unblockTimerRef.current);
        startRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
        setIsTouching(true);
      },
      onPointerUp: (event: PointerEvent<HTMLElement>) => {
        const start = startRef.current;
        if (!start || start.pointerId !== event.pointerId) return;
        startRef.current = null;
        setIsTouching(false);
        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;
        if (Math.abs(dx) < SWIPE_MIN_DISTANCE_PX || Math.abs(dx) <= Math.abs(dy)) return;
        isClickBlockedRef.current = true;
        unblockTimerRef.current = window.setTimeout(() => {
          isClickBlockedRef.current = false;
        }, CLICK_BLOCK_MS);
        // 핸들러는 렌더마다 새로 만들어지므로 항상 최신 onSwipe를 부른다.
        onSwipe(dx < 0 ? 1 : -1);
      },
      onPointerCancel: (event: PointerEvent<HTMLElement>) => {
        // 세로 스크롤을 브라우저가 가져가면 온다. 스와이프로 보지 않는다.
        if (startRef.current?.pointerId !== event.pointerId) return;
        startRef.current = null;
        setIsTouching(false);
      },
      onLostPointerCapture: (event: PointerEvent<HTMLElement>) => {
        // pointerup·pointercancel 뒤에는 이미 풀려 있다. 그것 없이 캡처만 잃었다면 터치 중 상태를 푼다(스와이프로 보지 않는다).
        if (startRef.current?.pointerId !== event.pointerId) return;
        startRef.current = null;
        setIsTouching(false);
      },
      onClickCapture: (event: MouseEvent<HTMLElement>) => {
        if (!isClickBlockedRef.current) return;
        isClickBlockedRef.current = false;
        event.preventDefault();
        event.stopPropagation();
      },
    },
  };
}
