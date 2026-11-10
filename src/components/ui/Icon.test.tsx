import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Icon } from './Icon';
import { ICON_NAMES } from './iconSources';

describe('Icon', () => {
  it('레이블이 없으면 장식으로 보고 화면 읽기에서 숨긴다', () => {
    const { container } = render(<Icon name="search" />);

    const icon = container.querySelector('[data-icon="search"]');
    expect(icon).toHaveAttribute('aria-hidden', 'true');
    expect(icon).not.toHaveAttribute('role');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('레이블이 있으면 그 이름의 이미지로 알린다', () => {
    render(<Icon name="cart" label="장바구니" />);

    expect(screen.getByRole('img', { name: '장바구니' })).not.toHaveAttribute('aria-hidden');
  });

  it('Figma Icon 10종을 모두 제공한다', () => {
    expect(ICON_NAMES).toEqual([
      'search',
      'cart',
      'user',
      'home',
      'menu',
      'trophy',
      'back',
      'next',
      'close',
      'trash',
    ]);
  });
});
