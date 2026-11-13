import { useLayoutEffect, useState } from 'react';

/**
 * 스크롤 영역(setElement를 ref로 붙인 요소)의 내용이 영역보다 길어 스크롤되는지 잰다(ROC-320).
 * 영역 높이는 고정이라 안쪽 내용(자식)이 늘고 줄어드는 것도 함께 지켜본다(근거 슬라이드가 열리고 닫힐 때).
 * 처음에는 레이아웃 효과 안에서 직접 재고, 이후 변화는 ResizeObserver로 따라간다. 없는 환경(jsdom)은 처음 한 번만 잰다.
 */
export function useIsOverflowing<T extends HTMLElement>(isEnabled: boolean) {
  // 콜백 ref로 요소를 받는다(렌더 중 ref.current를 읽지 않으려고 상태에 담는다).
  const [element, setElement] = useState<T | null>(null);
  const [isOverflowing, setIsOverflowing] = useState(false);

  useLayoutEffect(() => {
    if (!isEnabled || !element) return;
    const measure = () => {
      // 소수점 오차로 끝까지 닿아도 넘친다고 보지 않도록 1px 안쪽은 넘치지 않은 것으로 본다.
      setIsOverflowing(element.scrollHeight > element.clientHeight + 1);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    for (const child of Array.from(element.children)) observer.observe(child);
    return () => observer.disconnect();
  }, [element, isEnabled]);

  return { setElement, isOverflowing: isEnabled && isOverflowing };
}
