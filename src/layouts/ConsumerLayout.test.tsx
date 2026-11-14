import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../test/renderInRouter';
import { ConsumerLayout } from './ConsumerLayout';

function menus() {
  return screen.getAllByRole('navigation', { name: '소비자 메뉴' });
}

describe('ConsumerLayout(Header/Consumer·Tab Bar/Consumer)', () => {
  it('데스크톱 메뉴는 홈·장보기·상품 월드컵으로, 모바일 하단 탭은 홈·장보기·월드컵·마이로 이동한다', () => {
    renderInRouter(<ConsumerLayout>본문</ConsumerLayout>);

    const [desktopMenu, tabBar] = menus();
    const desktopLinks = within(desktopMenu).getAllByRole('link');
    expect(desktopLinks.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['홈', '/home'],
      ['장보기', '/shop'],
      ['상품 월드컵', '/worldcup'],
    ]);
    const tabLinks = within(tabBar).getAllByRole('link');
    expect(tabLinks.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['홈', '/home'],
      ['장보기', '/shop'],
      ['월드컵', '/worldcup'],
      ['마이', '/my'],
    ]);
  });

  // TC 시나리오 없음: ROC-336 — 하단 탭 장보기는 카테고리 메뉴로 오해되는 햄버거 대신 쇼핑백 아이콘을 쓴다
  it('ROC-336: 하단 탭 장보기는 카테고리 메뉴로 오해되는 햄버거(menu) 대신 쇼핑백 아이콘이다', () => {
    renderInRouter(<ConsumerLayout>본문</ConsumerLayout>);

    const [, tabBar] = menus();
    const shopLink = within(tabBar).getByRole('link', { name: '장보기' });
    expect(shopLink.querySelector('[data-icon="shoppingBag"]')).toBeInTheDocument();
    expect(shopLink.querySelector('[data-icon="menu"]')).not.toBeInTheDocument();
    // 헤더 장바구니 버튼과 같은 모양(카트)이면 혼동되므로 쓰지 않는다.
    expect(shopLink.querySelector('[data-icon^="cart"]')).not.toBeInTheDocument();
  });

  it('ROC-271: 상품 월드컵은 데스크톱 메뉴와 모바일 하단 탭 모두 월드컵 목록 링크다', () => {
    renderInRouter(<ConsumerLayout>본문</ConsumerLayout>);

    const [desktopMenu, tabBar] = menus();
    expect(within(desktopMenu).getByRole('link', { name: '상품 월드컵' })).toHaveAttribute(
      'href',
      '/worldcup',
    );
    expect(within(tabBar).getByRole('link', { name: '월드컵' })).toHaveAttribute(
      'href',
      '/worldcup',
    );
  });

  it('ROC-271: 월드컵 화면(/worldcup, 하위 주소 포함)에서는 월드컵 메뉴가 현재 메뉴다', () => {
    renderInRouter(<ConsumerLayout activePath="/worldcup/abc">본문</ConsumerLayout>);

    const [desktopMenu, tabBar] = menus();
    expect(within(desktopMenu).getByRole('link', { name: '상품 월드컵' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(tabBar).getByRole('link', { name: '월드컵' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(desktopMenu).getByRole('link', { name: '홈' })).not.toHaveAttribute(
      'aria-current',
    );
  });

  it('닉네임과 장바구니 개수를 보여 주고, 버튼은 콜백을 부른다', () => {
    const handleOpenCart = vi.fn();
    const handleLogout = vi.fn();
    const handleSearchSubmit = vi.fn();
    renderInRouter(
      <ConsumerLayout
        header={{
          nickname: '장보는곰',
          cartCount: 3,
          onOpenCart: handleOpenCart,
          onLogout: handleLogout,
          onSearchSubmit: handleSearchSubmit,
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

  // TC 시나리오 없음: ROC-273 — 모바일 하단 고정 바 뒤로 포커스 요소가 가려지지 않게 문서에 scroll-padding-bottom을 건다(WCAG 2.4.11)
  // scroll-padding-bottom 값은 index.css가 이 표시 속성으로 건다. jsdom은 CSS를 계산하지 않아 브라우저에서 확인한다.
  it('ROC-273: 전역 CSS가 scroll-padding-bottom을 거는 기준 속성(data-consumer-layout)을 단다', () => {
    const { container } = renderInRouter(<ConsumerLayout>본문</ConsumerLayout>);
    expect(container.querySelector('[data-consumer-layout]')).toBeInTheDocument();
  });

  // TC 시나리오 없음: ROC-336 — 헤더 고정 줄이 본문 포커스 요소를 가리지 않게 문서에 scroll-padding-top을 건다(WCAG 2.4.11)
  // scroll-padding-top 값은 index.css가 이 표시 속성으로 건다. jsdom은 CSS를 계산하지 않아 브라우저에서 확인한다.
  it('ROC-336: 헤더 고정 줄이 레이아웃 전체 안에서 붙도록 <header>가 배치에 참여하지 않는다(contents)', () => {
    const { container } = renderInRouter(<ConsumerLayout>본문</ConsumerLayout>);

    const layout = container.querySelector('[data-consumer-layout]');
    const stickyBar = container.querySelector('[data-consumer-sticky-header]');
    // 고정 줄 → <header> → 레이아웃. sticky는 가장 가까운 블록 부모 안에서만 붙으므로 <header>가 contents여야 한다.
    expect(stickyBar?.parentElement).toHaveClass('xl:contents');
    expect(stickyBar?.parentElement?.parentElement).toBe(layout);
  });

  // TC 시나리오 없음: ROC-340 — 화면이 모바일 하단을 자체로 그려도(상품 상세 행동 바) 공통 모바일 헤더는 그대로 보이고 하단 탭만 숨는다
  // 숨김은 CSS(:has)라 jsdom은 계산하지 않아 어느 요소에 숨김 클래스가 붙는지로 확인한다.
  it('ROC-340: 자체 하단 바 표시 속성이 있을 때 하단 탭 감싸개만 숨고 모바일 헤더는 숨지 않는다', () => {
    const { container } = renderInRouter(<ConsumerLayout>본문</ConsumerLayout>);

    const headers = Array.from(container.querySelectorAll('header'));
    const tabBarWrapper = container.querySelector('[data-consumer-layout]')?.lastElementChild;
    expect(headers).toHaveLength(2);
    for (const header of headers) {
      expect(header.className).not.toContain('data-own-mobile-bottom-bar');
      expect(header.parentElement?.className).not.toContain('data-own-mobile-bottom-bar');
    }
    expect(tabBarWrapper?.className).toContain('data-own-mobile-bottom-bar');
    expect(tabBarWrapper?.className).toContain('max-xl:');
  });
});
