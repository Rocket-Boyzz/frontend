import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../../App';
import { AuthProvider } from '../../auth/AuthProvider';
import { anonymousAuthSource } from '../../auth/staticAuthSource';
import { SCREEN_PREVIEW_PATH } from './paths';
import { ScreenPreviewPage } from './ScreenPreviewPage';
import { SCREEN_STATES } from './screenStates';

/**
 * main.tsx가 개발 서버에서 붙이는 것과 같은 라우트 구조(App 라우트 + /__dev/screens/:stateId)로 그린다.
 * 상태를 라우터 없이 따로 그리면, 상위 라우트(/__dev/screens/:stateId) 아래에서만 나는 오류를 놓친다.
 */
function renderPreview(stateId: string) {
  return render(
    <AuthProvider source={anonymousAuthSource}>
      <MemoryRouter initialEntries={[`${SCREEN_PREVIEW_PATH}/${stateId}`]}>
        <App
          devRoutes={
            <>
              <Route path={SCREEN_PREVIEW_PATH} element={<ScreenPreviewPage />} />
              <Route path={`${SCREEN_PREVIEW_PATH}/:stateId`} element={<ScreenPreviewPage />} />
            </>
          }
        />
      </MemoryRouter>
    </AuthProvider>,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('화면 상태 미리보기 라우트(/__dev/screens/:stateId)', () => {
  it.each(SCREEN_STATES.map((state) => [state.id, state] as const))(
    '%s 상태를 실제 앱 라우트 구조에서 오류 없이 그린다',
    (stateId, state) => {
      const consoleError = vi.spyOn(console, 'error');

      const { container } = renderPreview(stateId);

      expect(container.querySelector(`[data-screen-id="${state.screenId}"]`)).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
      expect(consoleError).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['consumer-home', '홈'],
    ['shop', '장보기'],
    ['product-detail-unavailable', '장보기'],
  ])('%s 상태는 헤더·하단 탭에 %s 메뉴를 현재 메뉴로 표시한다', (stateId, menuLabel) => {
    renderPreview(stateId);

    for (const menu of screen.getAllByRole('navigation', { name: '소비자 메뉴' })) {
      expect(within(menu).getByRole('link', { name: menuLabel })).toHaveAttribute(
        'aria-current',
        'page',
      );
    }
  });
});
