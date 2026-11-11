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

  it('ROC-280: 크기 클래스(size-*)를 넘기면 기본 24px 클래스를 빼고 그 크기로 그린다', () => {
    const { container } = render(<Icon name="cartFilled" className="size-8" />);

    const icon = container.querySelector('[data-icon="cartFilled"]');
    expect(icon).toHaveClass('size-8');
    expect(icon).not.toHaveClass('size-6');
  });

  it.each([
    ['text-fg size-8', 'size-8'],
    ['text-fg size-4', 'size-4'],
    ['mr-1 text-fg size-5', 'size-5'],
  ])(
    'ROC-280: 크기 클래스가 다른 클래스 뒤에 있어도("%s") 기본 size-6이 빠진다',
    (className, size) => {
      const { container } = render(<Icon name="cartFilled" className={className} />);

      const icon = container.querySelector('[data-icon="cartFilled"]');
      expect(icon).toHaveClass(size);
      expect(icon).not.toHaveClass('size-6');
    },
  );

  it('ROC-272: 하단 탭 아이콘(chart·bulb·trophyTab)은 Tab Bar/Business 크기인 22px로 그리고, Icon 목록에는 넣지 않는다', () => {
    const { container } = render(<Icon name="bulb" />);

    expect(container.querySelector('[data-icon="bulb"]')).toHaveClass('size-5.5');
    expect(container.querySelector('[data-icon="bulb"]')).not.toHaveClass('size-6');
    expect(ICON_NAMES).not.toContain('bulb');
    expect(ICON_NAMES).not.toContain('chart');
    // ROC-285: 월드컵 탭 아이콘은 24px trophy와 이름이 겹치지 않는 22px 전용 아이콘이다.
    expect(ICON_NAMES).not.toContain('trophyTab');
    const tabTrophy = render(<Icon name="trophyTab" />).container;
    expect(tabTrophy.querySelector('[data-icon="trophyTab"]')).toHaveClass('size-5.5');
  });

  it('Figma Icon 12종(Icon/Cart-empty·Cart-filled 포함)을 모두 제공한다', () => {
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
      'cartEmpty',
      'cartFilled',
    ]);
  });
});
