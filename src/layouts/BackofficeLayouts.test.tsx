import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../test/renderInRouter';
import { BusinessLayout } from './BusinessLayout';
import { OperatorLayout } from './OperatorLayout';

/*
 * TC 시나리오 없음: ROC-272 — 기업·운영자 헤더(로고·역할 배지·이름·메뉴·로그아웃)와 기업 모바일 하단 탭이 Figma 구조대로 나온다.
 * TC 시나리오 없음: ROC-285 — 기업 헤더 메뉴와 모바일 하단 탭에 "상품 월드컵"이 있고 /biz/worldcup에서 현재 메뉴로 표시된다.
 */

function linkSummaries(container: HTMLElement) {
  return within(container)
    .getAllByRole('link')
    .map((link) => [link.textContent, link.getAttribute('href')]);
}

describe('BusinessLayout(Header/Business·Header/Mobile·Tab Bar/Business, ROC-272)', () => {
  it('ROC-272: 헤더에 로고(홈 링크)·역할 배지 "기업"·회사명·로그아웃을 보여 준다', () => {
    const handleLogout = vi.fn();
    renderInRouter(
      <BusinessLayout companyName="가온식품" onLogout={handleLogout}>
        본문
      </BusinessLayout>,
    );

    const header = screen.getByRole('banner');
    const homeLink = within(header)
      .getAllByRole('link')
      .find((link) => link.getAttribute('href') === '/biz/admin' && link.querySelector('img'));
    expect(homeLink?.querySelector('img')).toHaveAttribute('src');
    expect(within(header).getByText('기업')).toBeInTheDocument();
    expect(within(header).getByText(/가온식품/)).toBeInTheDocument();
    fireEvent.click(within(header).getByRole('button', { name: '로그아웃' }));
    expect(handleLogout).toHaveBeenCalledTimes(1);
  });

  it('ROC-285: 데스크톱 메뉴는 관리자 페이지·상품 생성 도우미·상품 월드컵 순이다(Header/Business 30:102)', () => {
    renderInRouter(<BusinessLayout>본문</BusinessLayout>);

    const [desktopMenu] = screen.getAllByRole('navigation', { name: '기업 메뉴' });
    expect(linkSummaries(desktopMenu)).toEqual([
      ['관리자 페이지', '/biz/admin'],
      ['상품 생성 도우미', '/biz/create'],
      ['상품 월드컵', '/biz/worldcup'],
    ]);
  });

  it('ROC-285: 상품 월드컵 화면(/biz/worldcup)에서는 데스크톱 메뉴와 하단 탭 모두 상품 월드컵이 현재 메뉴다', () => {
    render(
      <MemoryRouter initialEntries={['/biz/worldcup']}>
        <BusinessLayout>본문</BusinessLayout>
      </MemoryRouter>,
    );

    const menus = screen.getAllByRole('navigation', { name: '기업 메뉴' });
    const [desktopMenu, tabBar] = menus;
    expect(
      within(desktopMenu)
        .getAllByRole('link')
        .filter((link) => link.getAttribute('aria-current') === 'page')
        .map((link) => link.textContent),
    ).toEqual(['상품 월드컵']);
    expect(
      within(tabBar)
        .getAllByRole('link')
        .filter((link) => link.getAttribute('aria-current') === 'page')
        .map((link) => link.textContent),
    ).toEqual(['월드컵']);
  });

  it('ROC-272: 모바일 하단 탭은 관리자·상품 생성 도우미·월드컵으로 이동하고, 현재 탭에 aria-current를 둔다', () => {
    render(
      <MemoryRouter initialEntries={['/biz/create']}>
        <BusinessLayout>본문</BusinessLayout>
      </MemoryRouter>,
    );

    const menus = screen.getAllByRole('navigation', { name: '기업 메뉴' });
    expect(menus).toHaveLength(2);
    const [desktopMenu, tabBar] = menus;
    expect(linkSummaries(tabBar)).toEqual([
      ['관리자', '/biz/admin'],
      ['상품 생성 도우미', '/biz/create'],
      ['월드컵', '/biz/worldcup'],
    ]);
    for (const menu of [desktopMenu, tabBar]) {
      const current = within(menu)
        .getAllByRole('link')
        .filter((link) => link.getAttribute('aria-current') === 'page');
      expect(current.map((link) => link.textContent)).toEqual(['상품 생성 도우미']);
    }
  });
});

describe('기업 모바일 헤더 한 줄 유지 (ROC-272)', () => {
  // jsdom은 CSS를 계산하지 않아 줄바꿈을 직접 잴 수 없다. 한 줄을 지키는 클래스(실측은 브라우저 390·360)를 고정한다.
  it('ROC-272: 회사명이 길어도 오른쪽 묶음이 줄을 바꾸지 않게 이름만 말줄임한다', () => {
    const longName = '주식회사 가온식품 푸드랩 프리미엄 가공식품 유통사업본부 서울지점';
    renderInRouter(
      <BusinessLayout companyName={longName} onLogout={vi.fn()}>
        본문
      </BusinessLayout>,
    );

    const header = screen.getByRole('banner');
    const name = within(header).getByText(longName);
    const rightGroup = name.parentElement as HTMLElement;
    expect(name).toHaveClass('min-w-0', 'truncate');
    expect(rightGroup).toHaveClass('min-w-0', 'max-xl:flex-1', 'max-xl:basis-0');
    // 배지·로그아웃은 줄어들지 않고, 로고도 줄어들지 않는다.
    expect(within(header).getByRole('button', { name: '로그아웃' })).toHaveClass('shrink-0');
    expect(within(header).getByText('기업')).toHaveClass('shrink-0');
    expect(name.closest('a')).toBeNull();
    expect(within(header).getAllByRole('link')[0]).toHaveClass('max-xl:shrink-0');
  });
});

describe('OperatorLayout(Header/Admin, ROC-272)', () => {
  it('ROC-272: 헤더에 로고(홈 링크)·역할 배지 "운영자"·로그아웃을 보여 주고, 운영자 이름은 보여 주지 않는다', () => {
    const handleLogout = vi.fn();
    renderInRouter(<OperatorLayout onLogout={handleLogout}>본문</OperatorLayout>);

    const header = screen.getByRole('banner');
    const homeLink = within(header)
      .getAllByRole('link')
      .find((link) => link.getAttribute('href') === '/admin' && link.querySelector('img'));
    expect(homeLink?.querySelector('img')).toHaveAttribute('src');
    expect(within(header).getByText('운영자')).toBeInTheDocument();
    expect(within(header).queryByText(/님/)).not.toBeInTheDocument();
    fireEvent.click(within(header).getByRole('button', { name: '로그아웃' }));
    expect(handleLogout).toHaveBeenCalledTimes(1);
  });

  it('ROC-272: 메뉴는 운영자 페이지·장보기뿐이고 하단 탭은 없다(운영자 화면은 데스크톱 전용, Figma Admin은 1440만)', () => {
    renderInRouter(<OperatorLayout>본문</OperatorLayout>);

    const menus = screen.getAllByRole('navigation', { name: '운영자 메뉴' });
    expect(menus).toHaveLength(1);
    expect(linkSummaries(menus[0])).toEqual([
      ['운영자 페이지', '/admin'],
      ['장보기', '/shop'],
    ]);
    expect(screen.queryByText(/월드컵/)).not.toBeInTheDocument();
  });
});
