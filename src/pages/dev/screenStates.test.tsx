import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import { SCREEN_STATES } from './screenStates';

describe('화면 상태 미리보기 목록', () => {
  it('상태 id가 겹치지 않는다', () => {
    const ids = SCREEN_STATES.map((state) => state.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(SCREEN_STATES.map((state) => [state.id, state] as const))(
    '%s 상태를 화면 ID와 h1이 있는 화면으로 그린다',
    (_id, state) => {
      const { container } = renderInRouter(<>{state.render()}</>);

      expect(container.querySelector(`[data-screen-id="${state.screenId}"]`)).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    },
  );

  it.each([
    ['biz-dashboard-no-data-in-period', ['399:4055']],
    ['biz-insights-no-data-in-period', []],
  ])('ROC-181 %s 상태는 고른 기간 반응 없음 안내를 그린다', (id, figmaNodes) => {
    const state = SCREEN_STATES.find((item) => item.id === id);
    expect(state?.figmaNodes).toEqual(figmaNodes);
    renderInRouter(<>{state?.render()}</>);
    expect(screen.getByText('고른 기간에 수집된 반응이 없습니다.')).toBeInTheDocument();
  });
});
