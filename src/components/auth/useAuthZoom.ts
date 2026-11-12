import { useEffect, useState } from 'react';

/**
 * 인증 화면(AuthShell)을 낮은 데스크톱 화면에서 비례 축소하는 배율(CSS zoom)을 구한다(ROC-277).
 * 화면 높이가 811 이상이면 1(그대로)이고, 그보다 낮으면 높이/811로 줄여서 안쪽 화면 높이가 늘 811이 되게 한다.
 * 예: Windows 배율 125%의 1536×730은 0.9로, 브라우저를 90%로 줄여 본 1707×811과 같은 모습이다.
 * - 811: 사용자가 "브라우저 90%(약 1707×811)에서 제대로 보인다"고 확인한 높이다. 소비자·기업·운영자 패널의 글·장식이 모두 들어가는 높이(소비자 751,
 *   기업 735, 운영자 760)에 여유를 둔 값이라 이 높이에서는 장식을 숨기거나 줄이지 않는다. Figma 기준 900 이상은 지금과 같다.
 * - 0.7: 이보다 작게 줄이면 글자가 너무 작아진다(13px → 9px). 화면 높이 약 568 미만에서는 배율을 더 줄이지 않고 패널이 자체 높이 대응(그림 축소·여백 줄이기)을 쓴다.
 * 높이에 비례하게 한 이유: 고정 0.9로 하면 899와 900에서 안쪽 높이가 999와 900으로 뛰고, 낮은 높이(650 등)에서는 모자란다.
 */
export const AUTH_ZOOM_BASE_HEIGHT = 811;
export const AUTH_ZOOM_MIN = 0.7;

/** 화면 높이(CSS px)에 맞는 배율. 기준 높이 이상이면 1. 소수 셋째 자리까지만 쓴다. */
export function authZoomFor(viewportHeight: number): number {
  if (!(viewportHeight > 0) || viewportHeight >= AUTH_ZOOM_BASE_HEIGHT) return 1;
  return Math.max(
    AUTH_ZOOM_MIN,
    Math.round((viewportHeight / AUTH_ZOOM_BASE_HEIGHT) * 1000) / 1000,
  );
}

function currentZoom(): number {
  return typeof window === 'undefined' ? 1 : authZoomFor(window.innerHeight);
}

/** 창 높이가 바뀌면(브라우저 확대·축소 포함) 배율을 다시 구한다. 처음 값은 첫 렌더에서 바로 구해 첫 프레임부터 맞다. */
export function useAuthZoom(): number {
  const [zoom, setZoom] = useState(currentZoom);

  useEffect(() => {
    function handleResize() {
      setZoom(currentZoom());
    }
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return zoom;
}
