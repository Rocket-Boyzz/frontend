import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { GridLines } from './GridLines';

describe('GridLines', () => {
  it('세로선 층은 x=48부터 높이 전체, 가로선 층은 y=48부터 너비 전체를 덮는다(Figma 204:108)', () => {
    const { container } = render(<GridLines />);

    const vertical = container.querySelector('.grid-lines-vertical');
    const horizontal = container.querySelector('.grid-lines-horizontal');
    expect(vertical).toHaveClass('inset-y-0', 'left-12', 'right-0');
    expect(horizontal).toHaveClass('inset-x-0', 'top-12', 'bottom-0');
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
  });
});
