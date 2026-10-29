import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../test/renderInRouter';
import { ConsumerLayout } from './ConsumerLayout';

function menus() {
  return screen.getAllByRole('navigation', { name: '소비자 메뉴' });
}

describe('ConsumerLayout(Header/Consumer·Tab Bar/Consumer)', () => {
  it('데스크톱 메뉴는 홈·장보기로, 모바일 하단 탭은 홈·장보기·마이로 이동한다', () => {
    renderInRouter(<ConsumerLayout>본문</ConsumerLayout>);

    const [desktopMenu, tabBar] = menus();
    const desktopLinks = within(desktopMenu).getAllByRole('link');
    expect(desktopLinks.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['홈', '/home'],
      ['장보기', '/shop'],
    ]);
    const tabLinks = within(tabBar).getAllByRole('link');
    expect(tabLinks.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['홈', '/home'],
      ['장보기', '/shop'],
      ['마이', '/my'],
    ]);
  });

  it('신상 월드컵은 이동할 화면이 없어 링크로 두지 않는다', () => {
    renderInRouter(<ConsumerLayout>본문</ConsumerLayout>);

    const [desktopMenu, tabBar] = menus();
    expect(within(desktopMenu).getByText('신상 월드컵').closest('a')).toBeNull();
    expect(within(tabBar).getByText('월드컵').closest('a')).toBeNull();
  });

  it('닉네임과 장바구니 개수를 보여 주고, 버튼은 콜백을 부른다', () => {
    const handleOpenCart = vi.fn();
    const handleLogout = vi.fn();
    const handleSearchSubmit = vi.fn();
    const handleOpenCategoryMenu = vi.fn();
    renderInRouter(
      <ConsumerLayout
        header={{
          nickname: '장보는곰',
          cartCount: 3,
          onOpenCart: handleOpenCart,
          onLogout: handleLogout,
          onSearchSubmit: handleSearchSubmit,
          onOpenCategoryMenu: handleOpenCategoryMenu,
        }}
      >
        본문
      </ConsumerLayout>,
    );

    expect(screen.getByText('장보는곰 님')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '마이페이지' })).toHaveAttribute('href', '/my');

    const cartButtons = screen.getAllByRole('button', { name: '장바구니, 3개 담김' });
    expect(cartButtons).toHaveLength(2);
    fireEvent.click(cartButtons[0]);
    expect(handleOpenCart).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: '로그아웃' }));
    expect(handleLogout).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: '카테고리' }));
    expect(handleOpenCategoryMenu).toHaveBeenCalledTimes(1);

    fireEvent.change(screen.getByRole('textbox', { name: '상품 검색' }), {
      target: { value: '  비빔면 ' },
    });
    fireEvent.click(screen.getByRole('button', { name: '검색' }));
    expect(handleSearchSubmit).toHaveBeenCalledWith('비빔면');
  });

  it('장바구니가 비었으면 개수 배지를 두지 않는다', () => {
    renderInRouter(<ConsumerLayout header={{ cartCount: 0 }}>본문</ConsumerLayout>);

    expect(screen.getAllByRole('button', { name: '장바구니' })).toHaveLength(2);
  });

  function currentMenuLabels() {
    return menus().map((menu) =>
      within(menu)
        .getAllByRole('link')
        .filter((link) => link.getAttribute('aria-current') === 'page')
        .map((link) => link.textContent),
    );
  }

  it('실제 라우트에서는 지금 주소로 현재 메뉴를 고른다(상품 상세는 장보기)', () => {
    render(
      <MemoryRouter initialEntries={['/shop/products/p-1']}>
        <ConsumerLayout>본문</ConsumerLayout>
      </MemoryRouter>,
    );

    expect(currentMenuLabels()).toEqual([['장보기'], ['장보기']]);
  });

  it('activePath를 주면 지금 주소 대신 그 주소로 현재 메뉴를 고른다(화면 상태 미리보기)', () => {
    render(
      <MemoryRouter initialEntries={['/__dev/screens/consumer-home']}>
        <ConsumerLayout activePath="/home">본문</ConsumerLayout>
      </MemoryRouter>,
    );

    expect(currentMenuLabels()).toEqual([['홈'], ['홈']]);
  });
});
