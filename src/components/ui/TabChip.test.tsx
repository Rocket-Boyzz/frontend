import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TabChip } from './TabChip';
import { tabChipClassName } from './tabChipStyles';

describe('TabChip', () => {
  it('고른 칩은 aria-pressed=true와 ink 바탕, 고르지 않은 칩은 false와 흰 바탕이다', () => {
    render(
      <>
        <TabChip selected>전체</TabChip>
        <TabChip selected={false}>음료</TabChip>
      </>,
    );

    const selected = screen.getByRole('button', { name: '전체' });
    expect(selected).toHaveAttribute('aria-pressed', 'true');
    expect(selected).toHaveClass('bg-ink', 'text-on-ink');

    const unselected = screen.getByRole('button', { name: '음료' });
    expect(unselected).toHaveAttribute('aria-pressed', 'false');
    expect(unselected).toHaveClass('bg-surface', 'border-line2');
  });

  it('고르는 칩이 아니면(selected 없음) aria-pressed를 두지 않는다', () => {
    render(<TabChip>카테고리</TabChip>);

    expect(screen.getByRole('button', { name: '카테고리' })).not.toHaveAttribute('aria-pressed');
  });

  it('ROC-35: 링크에 붙이는 클래스는 칩과 같은 모양이다', () => {
    expect(tabChipClassName()).toContain('rounded-pill');
    expect(tabChipClassName()).toContain('bg-surface');
    expect(tabChipClassName({ selected: true, className: 'mt-2' })).toContain('bg-ink');
    expect(tabChipClassName({ className: 'mt-2' })).toContain('mt-2');
  });
});
