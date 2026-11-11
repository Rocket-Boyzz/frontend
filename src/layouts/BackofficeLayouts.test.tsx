import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../test/renderInRouter';
import { BusinessLayout } from './BusinessLayout';
import { OperatorLayout } from './OperatorLayout';

/*
 * TC 시나리오 없음: ROC-272 — 기업·운영자 헤더(로고·역할 배지·이름·메뉴·로그아웃)와 기업 모바일 하단 탭이 Figma 구조대로 나온다.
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

  it('ROC-272: 데스크톱 메뉴는 관리자 페이지·상품 생성 도우미뿐이다(상품 월드컵은 확장 기능이라 넣지 않는다)', () => {
    renderInRouter(<BusinessLayout>본문</BusinessLayout>);

    const [desktopMenu] = screen.getAllByRole('navigation', { name: '기업 메뉴' });
    expect(linkSummaries(desktopMenu)).toEqual([
      ['관리자 페이지', '/biz/admin'],
      ['상품 생성 도우미', '/biz/create'],
    ]);
    expect(screen.queryByText(/월드컵/)).not.toBeInTheDocument();
  });

  it('ROC-272: 모바일 하단 탭은 관리자·상품 생성 도우미로 이동하고, 현재 탭에 aria-current를 둔다', () => {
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
    ]);
    for (const menu of [desktopMenu, tabBar]) {
      const current = within(menu)
        .getAllByRole('link')
        .filter((link) => link.getAttribute('aria-current') === 'page');
      expect(current.map((link) => link.textContent)).toEqual(['상품 생성 도우미']);
    }
  });
});

describe('OperatorLayout(Header/Admin, ROC-272)', () => {
  it('ROC-272: 헤더에 로고(홈 링크)·역할 배지 "운영자"·운영자 아이디·로그아웃을 보여 준다', () => {
    const handleLogout = vi.fn();
    renderInRouter(
      <OperatorLayout operatorName="ops" onLogout={handleLogout}>
        본문
      </OperatorLayout>,
    );

    const header = screen.getByRole('banner');
    const homeLink = within(header)
      .getAllByRole('link')
      .find((link) => link.getAttribute('href') === '/admin' && link.querySelector('img'));
    expect(homeLink?.querySelector('img')).toHaveAttribute('src');
    expect(within(header).getByText('운영자')).toBeInTheDocument();
    expect(within(header).getByText(/ops/)).toBeInTheDocument();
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
