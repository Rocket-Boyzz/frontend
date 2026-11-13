import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import { AuthShell } from './AuthShell';
import { AUTH_ZOOM_BASE_HEIGHT, AUTH_ZOOM_MIN, authZoomFor, useAuthZoom } from './useAuthZoom';

const ORIGINAL_INNER_HEIGHT = window.innerHeight;

function setInnerHeight(height: number) {
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: height });
}

afterEach(() => {
  setInnerHeight(ORIGINAL_INNER_HEIGHT);
});

// TC 시나리오 없음: ROC-277 — 낮은 데스크톱 화면에서 인증 화면(AuthShell)을 높이에 비례해 축소하고, 811 이상(Figma 900 포함)은 그대로 둔다. 실제 배율 적용은 브라우저에서 확인한다.
describe('authZoomFor (ROC-277)', () => {
  it('ROC-277: 기준 높이(811) 이상이면 1이라 Figma 900·1080은 그대로다', () => {
    expect(authZoomFor(900)).toBe(1);
    expect(authZoomFor(AUTH_ZOOM_BASE_HEIGHT)).toBe(1);
    expect(authZoomFor(1440)).toBe(1);
  });

  it('ROC-277: 낮으면 높이/811이다. Windows 배율 125%의 730은 0.9(브라우저 90%와 같은 안쪽 높이 811)', () => {
    expect(authZoomFor(730)).toBe(0.9);
    // 안쪽 높이(창 높이 ÷ 배율)는 기준 높이 811에 가깝다.
    expect(730 / authZoomFor(730)).toBeCloseTo(AUTH_ZOOM_BASE_HEIGHT, -1);
    expect(authZoomFor(768)).toBe(0.947);
    expect(authZoomFor(650)).toBe(0.801);
  });

  it('ROC-277: 0.7 아래로는 줄이지 않는다', () => {
    expect(authZoomFor(500)).toBe(AUTH_ZOOM_MIN);
    expect(authZoomFor(100)).toBe(AUTH_ZOOM_MIN);
  });

  it('ROC-277: 높이를 알 수 없으면(0·NaN) 줄이지 않는다', () => {
    expect(authZoomFor(0)).toBe(1);
    expect(authZoomFor(Number.NaN)).toBe(1);
  });
});

describe('useAuthZoom·AuthShell 배율 (ROC-277)', () => {
  it('ROC-277: 처음 값은 첫 렌더에서 바로 구하고, 창 높이가 바뀌면 다시 구한다', () => {
    setInnerHeight(730);
    const { result } = renderHook(() => useAuthZoom());
    expect(result.current).toBe(0.9);

    act(() => {
      setInnerHeight(900);
      window.dispatchEvent(new Event('resize'));
    });

    expect(result.current).toBe(1);
  });

  it('ROC-277: 낮은 화면이면 AuthShell 루트가 배율 변수를 갖고, 데스크톱(lg)에서만 zoom·높이 보정을 쓴다', () => {
    setInnerHeight(730);
    const { container } = renderInRouter(
      <AuthShell screenId="SCR-014" panel={<aside />} mobileHeader={<header />}>
        <form />
      </AuthShell>,
    );

    const root = container.querySelector('[data-screen-id="SCR-014"]') as HTMLElement;
    expect(root.style.getPropertyValue('--auth-zoom')).toBe('0.9');
    // 1024px 미만(모바일)은 기존 h-dvh 그대로이고, lg 이상에서만 zoom과 100dvh ÷ 배율 높이를 쓴다.
    expect(root).toHaveClass(
      'h-dvh',
      'lg:h-[calc(100dvh/var(--auth-zoom,1))]',
      'lg:[zoom:var(--auth-zoom,1)]',
    );
  });

  it('ROC-277: 811 이상이면 배율 변수를 두지 않아 지금과 같다', () => {
    setInnerHeight(900);
    const { container } = renderInRouter(
      <AuthShell screenId="SCR-014" panel={<aside />} mobileHeader={<header />}>
        <form />
      </AuthShell>,
    );

    const root = container.querySelector('[data-screen-id="SCR-014"]') as HTMLElement;
    expect(root.style.getPropertyValue('--auth-zoom')).toBe('');
  });
});
