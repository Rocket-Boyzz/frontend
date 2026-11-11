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

  it('ROC-272: 하단 탭 아이콘(chart·bulb)은 Tab Bar/Business 크기인 22px로 그리고, Icon 10종 목록에는 넣지 않는다', () => {
    const { container } = render(<Icon name="bulb" />);

    expect(container.querySelector('[data-icon="bulb"]')).toHaveClass('size-5.5');
    expect(container.querySelector('[data-icon="bulb"]')).not.toHaveClass('size-6');
    expect(ICON_NAMES).not.toContain('bulb');
    expect(ICON_NAMES).not.toContain('chart');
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
