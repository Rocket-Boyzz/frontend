import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Icon, type IconProps } from './Icon';
import { ICON_NAMES, SIZED_ICON_SOURCES } from './iconSources';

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

  it('Figma Icon 14종(Icon/Cart-empty·Cart-filled·Check·Shopping-bag 포함)을 모두 제공한다', () => {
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
      'check',
      'trash',
      'cartEmpty',
      'cartFilled',
      'shoppingBag',
    ]);
  });

  it.each([
    ['back', 16, 'size-4'],
    ['menu', 16, 'size-4'],
    ['close', 16, 'size-4'],
    ['close', 20, 'size-5'],
    ['check', 14, 'size-3.5'],
    ['check', 16, 'size-4'],
    ['dash', 16, 'size-4'],
    ['next', 16, 'size-4'],
    ['chevDown', 16, 'size-4'],
    ['chevDown', 18, 'size-4.5'],
    ['disclosure', 10, 'size-2.5'],
  ] as const)(
    'ROC-276: %s 아이콘을 %ipx로 그리면 그 크기 원본을 쓰고 기본 size-6을 빼고 %s로 그린다',
    (name, size, sizeClass) => {
      const { container } = render(<Icon {...({ name, size } as IconProps)} />);

      const icon = container.querySelector(`[data-icon="${name}"]`);
      expect(icon).toHaveClass(sizeClass);
      expect(icon).not.toHaveClass('size-6');
      const source = (SIZED_ICON_SOURCES[name] as Record<number, string>)[size];
      expect(source).toBeTruthy();
      expect((icon as HTMLElement).style.maskImage).toContain(source);
    },
  );

  it('ROC-276: 크기를 고른 아이콘도 레이블이 없으면 장식이고, 크기 클래스(size-*)를 넘기면 그 크기를 따른다', () => {
    const { container } = render(<Icon name="close" size={20} className="size-8" />);

    const icon = container.querySelector('[data-icon="close"]');
    expect(icon).toHaveAttribute('aria-hidden', 'true');
    expect(icon).toHaveClass('size-8');
    expect(icon).not.toHaveClass('size-5');
  });

  it('ROC-276: 24px 체크(Icon/Check)는 크기를 생략해 그리고, 14·16px 체크와 같은 이름을 쓴다', () => {
    const { container } = render(<Icon name="check" />);

    expect(container.querySelector('[data-icon="check"]')).toHaveClass('size-6');
    expect(ICON_NAMES).toContain('check');
  });

  it('ROC-276: 24px 세트(ICON_NAMES)는 크기별 원본 이름(dash·chevDown·disclosure)과 섞이지 않는다', () => {
    expect(ICON_NAMES).not.toContain('dash');
    expect(ICON_NAMES).not.toContain('chevDown');
    expect(ICON_NAMES).not.toContain('disclosure');
  });
});
