import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Badge } from './Badge';

describe('Badge', () => {
  it.each([
    ['point', ['bg-point', 'text-on-point'], ['border']],
    ['info', ['border', 'border-primary', 'text-primary'], ['bg-point', 'bg-ok-tint']],
    ['success', ['border', 'border-primary', 'bg-ok-tint', 'text-ok'], ['bg-point']],
  ] as const)('%s 톤은 Figma 배지 색 토큰을 쓴다', (tone, present, absent) => {
    render(<Badge tone={tone}>상태</Badge>);

    const badge = screen.getByText('상태');
    for (const className of present) expect(badge).toHaveClass(className);
    for (const className of absent) expect(badge).not.toHaveClass(className);
  });
});
