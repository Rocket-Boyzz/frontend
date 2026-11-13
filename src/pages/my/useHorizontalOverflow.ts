import { type RefObject, useLayoutEffect, useState } from 'react';

/**
 * 요소가 가로로 넘치는지(scrollWidth > clientWidth). 가로 스크롤 영역을 키보드 Tab 정지점으로 둘지 정할 때 쓴다(WCAG 2.1.1).
 * 처음 그리기 전에 한 번 재고, 이후 요소와 자식의 크기가 바뀌면(화면 너비·글자 크기 변화) ResizeObserver로 다시 잰다. 자식이 늘고 줄어드는 경우는 measureKey를 바꿔 다시 재게 한다.
 * ResizeObserver가 없는 환경(jsdom)은 처음과 measureKey가 바뀔 때만 잰다.
 * src/pages/biz/useIsOverflowing(ROC-320)과 같은 방식이지만 그것은 세로(scrollHeight)만 재고 요소를 상태로 받는다. 가로가 필요해 따로 둔다.
 */
export function useHorizontalOverflow(
  ref: RefObject<HTMLElement | null>,
  measureKey: unknown,
): boolean {
  const [isOverflowing, setIsOverflowing] = useState(false);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) {
      setIsOverflowing(false);
      return;
    }
    // 소수점 오차로 끝까지 닿아도 넘친다고 보지 않도록 1px 안쪽은 넘치지 않은 것으로 본다(useIsOverflowing과 같다).
    const measure = () => setIsOverflowing(element.scrollWidth > element.clientWidth + 1);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    for (const child of Array.from(element.children)) observer.observe(child);
    return () => observer.disconnect();
  }, [ref, measureKey]);

  return isOverflowing;
}
