import { screen, within } from '@testing-library/react';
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

  it('ROC-181 biz-dashboard-no-data-in-period 상태는 고른 기간 반응 없음 안내를 그린다', () => {
    const state = SCREEN_STATES.find((item) => item.id === 'biz-dashboard-no-data-in-period');
    expect(state?.figmaNodes).toEqual(['399:4055']);
    renderInRouter(<>{state?.render()}</>);
    expect(screen.getByText('고른 기간에 수집된 반응이 없습니다.')).toBeInTheDocument();
  });

  it('ROC-229 biz-insights-no-data-in-period 상태는 데이터 없음 안내(Figma 511:4970)를 그린다', () => {
    const state = SCREEN_STATES.find((item) => item.id === 'biz-insights-no-data-in-period');
    expect(state?.figmaNodes).toEqual(['511:4970']);
    renderInRouter(<>{state?.render()}</>);
    expect(screen.getByText('아직 이 기간에 조회한 소비자가 없어요')).toBeInTheDocument();
  });

  it('ROC-63 biz-insights-history-failed 상태는 지난 리포트·기록 고르기를 두고 머리 아래에 실패 안내를 그린다', () => {
    const state = SCREEN_STATES.find((item) => item.id === 'biz-insights-history-failed');
    renderInRouter(<>{state?.render()}</>);
    const panel = within(screen.getByRole('region', { name: 'AI 인사이트 리포트' }));
    expect(panel.getByLabelText('생성 기록')).toBeInTheDocument();
    expect(panel.getByRole('button', { name: '새로 만들기' })).toBeEnabled();
    expect(panel.getByRole('alert')).toHaveTextContent(
      '새 리포트를 만들지 못했어요. 아래는 지난 리포트예요.',
    );
    expect(panel.getByRole('button', { name: '다시 시도' })).toBeEnabled();
  });

  it('ROC-63 biz-insights-history-paused 상태는 지난 리포트 위에 일시 중단 안내만 그린다(다시 시도 없음)', () => {
    const state = SCREEN_STATES.find((item) => item.id === 'biz-insights-history-paused');
    renderInRouter(<>{state?.render()}</>);
    const panel = within(screen.getByRole('region', { name: 'AI 인사이트 리포트' }));
    expect(panel.getByLabelText('생성 기록')).toBeInTheDocument();
    expect(panel.getByText(/^리포트 생성을 일시 중단했어요\./)).toBeInTheDocument();
    expect(panel.queryByRole('button', { name: '다시 시도' })).not.toBeInTheDocument();
  });

  it('ROC-232 소분류 줄 상태 3개는 Figma 프레임에 대응하고 중분류·소분류 선택을 그린다', () => {
    const find = (id: string) => SCREEN_STATES.find((item) => item.id === id);
    expect(find('shop-subcategory')?.figmaNodes).toEqual(['544:3191', '545:3519']);
    expect(find('shop-subcategory-expanded')?.figmaNodes).toEqual(['545:3295', '545:3605']);
    expect(find('shop-subcategory-many')?.figmaNodes).toEqual(['545:3400']);

    const { unmount } = renderInRouter(<>{find('shop-subcategory')?.render()}</>);
    let group = screen.getByRole('group', { name: '스낵/과자 소분류' });
    expect(within(group).getByRole('button', { name: '쿠키/비스킷' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(
      within(screen.getByRole('group', { name: '분류' })).getByRole('button', {
        name: '스낵/과자',
      }),
    ).toHaveAttribute('aria-pressed', 'true');
    unmount();

    const many = renderInRouter(<>{find('shop-subcategory-many')?.render()}</>);
    group = screen.getByRole('group', { name: '냉동/간편조리식품 소분류' });
    // '전체' 칩 + 소분류 19개. 소분류를 고르지 않아 '전체'가 선택 상태다.
    expect(within(group).getAllByRole('button')).toHaveLength(20);
    expect(within(group).getByRole('button', { name: '전체' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    many.unmount();
  });
});
