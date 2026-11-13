import { useLayoutEffect, useState } from 'react';

/**
 * 요소가 받은 높이에 맞춰 안쪽 그림을 비례 축소하는 배율을 구한다(ROC-277).
 * 높이는 flex로 줄어든 요소(setElement를 ref로 붙인 칸)의 실제 높이를 ResizeObserver로 읽는다. 원래 높이(designHeight)보다 크면 키우지 않고 1이다.
 * 처음에는 레이아웃 효과 안에서 직접 재서 첫 화면이 그려지기 전에 배율이 맞고, 이후 크기 변화는 ResizeObserver로 따라간다. 없는 환경(jsdom)은 늘 1이다.
 * 배율이 minScale보다 작아지면 isTooSmall이다. 그림이 읽을 수 없을 만큼 작아져서 쓰는 쪽이 감춘다.
 */
export function useFitScale<T extends HTMLElement>(designHeight: number, minScale: number) {
  // 콜백 ref로 요소를 받는다(렌더 중 ref.current를 읽지 않으려고 상태에 담는다).
  const [element, setElement] = useState<T | null>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    if (!element || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      const rect = element.getBoundingClientRect();
      // getBoundingClientRect는 CSS zoom(AuthShell의 낮은 화면 축소, ROC-277)을 곱한 화면 크기다. 요소 안쪽 단위(400 기준)로 맞추려고
      // 너비(offsetWidth는 정수이고 칸 너비가 커서 오차가 작다)와의 비로 zoom을 구해 나눈다. zoom이 없으면 1이다.
      const zoom = element.offsetWidth > 0 ? rect.width / element.offsetWidth : 1;
      const height = zoom > 0 ? rect.height / zoom : rect.height;
      // 반 픽셀 안쪽 오차는 원래 크기로 본다. 1 아래로 살짝 줄어 Figma와 어긋나거나 흐려지는 것을 막는다.
      setScale(height >= designHeight - 0.5 ? 1 : Math.max(0, height / designHeight));
    };
    // 레이아웃 효과 안에서 먼저 한 번 재서 첫 프레임부터 맞춘다. ResizeObserver의 첫 알림은 그 뒤 프레임에 오기도 한다.
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [element, designHeight]);

  return { setElement, scale, isTooSmall: scale < minScale };
}
