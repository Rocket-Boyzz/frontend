import { useEffect, useEffectEvent } from 'react';

/** 데스크톱 레이아웃이 시작하는 너비. Tailwind `xl`(80rem = 1280px)과 같다. */
const DESKTOP_MEDIA_QUERY = '(min-width: 80rem)';

/**
 * 모바일 전용 전체 화면(카테고리·검색)은 창이 데스크톱 너비(1280px)가 되면 닫는다.
 * 모바일 헤더는 이 너비부터 숨겨지는데(xl:hidden), 그 안에서 열린 대화상자는 크기가 0이 되면서도
 * 배경 스크롤 잠금과 inert가 남아 화면 전체가 눌리지 않게 된다. 이미 그 너비에서 열렸다면 바로 닫는다.
 */
export function useCloseAtDesktopWidth(onClose: () => void) {
  const handleClose = useEffectEvent(onClose);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia(DESKTOP_MEDIA_QUERY);
    if (media.matches) handleClose();
    function handleChange(event: { matches: boolean }) {
      if (event.matches) handleClose();
    }
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, []);
}
