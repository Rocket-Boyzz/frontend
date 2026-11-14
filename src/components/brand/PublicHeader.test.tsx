import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import { PublicHeader } from './PublicHeader';

describe('PublicHeader(랜딩 SCR-001·약관 SCR-035·036 공통 상단)', () => {
  it('ROC-318·333: 우측 메뉴는 "기업용 서비스 · 로그인" 텍스트 링크 두 개뿐이고 각각 /biz(기업 온보딩)·/login 으로 간다', () => {
    renderInRouter(<PublicHeader />);

    const nav = screen.getByRole('navigation', { name: '처음 화면 메뉴' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual(['기업용 서비스', '로그인']);
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/biz', '/login']);
  });

  it('ROC-318: 상품 월드컵 글자와 시작하기 버튼은 헤더에 없다', () => {
    renderInRouter(<PublicHeader />);

    const header = screen.getByRole('banner');
    expect(within(header).queryByText('상품 월드컵')).not.toBeInTheDocument();
    expect(within(header).queryByRole('link', { name: '시작하기' })).not.toBeInTheDocument();
  });

  // jsdom은 레이아웃을 잴 수 없어 아래 두 테스트는 클래스로 확인한다. 실제 높이·한 줄·글자 확대는 브라우저에서 확인한다.
  it('ROC-318: 기업용 서비스는 로그인과 같은 글자 링크 모양이고 모바일에서도 보인다(테두리·배경 버튼이 아니다)', () => {
    renderInRouter(<PublicHeader />);

    const biz = screen.getByRole('link', { name: '기업용 서비스' });
    const login = screen.getByRole('link', { name: '로그인' });
    expect(biz.className).toBe(login.className);
    expect(biz).toHaveClass('text-body-sm-strong', 'text-fg2', 'whitespace-nowrap');
    expect(biz.className).not.toMatch(/(^|\s)(border|bg-|h-|px-|py-)/);
    expect(biz.className).not.toMatch(/hidden/);
  });

  it('ROC-318: 링크의 클릭·포커스 영역은 세로로 24px 이상이고 글자는 가운데에 둔다(WCAG 2.2 목표 크기)', () => {
    renderInRouter(<PublicHeader />);

    for (const name of ['기업용 서비스', '로그인']) {
      // 글자(13px, 줄 높이 약 20)는 그대로 두고 영역만 늘린다. inline-flex·items-center로 글자를 세로 가운데에 둔다.
      expect(screen.getByRole('link', { name })).toHaveClass(
        'inline-flex',
        'items-center',
        'min-h-6',
      );
    }
  });

  it('ROC-318: 헤더 높이는 최소 높이(모바일 58·데스크톱 72)만 정하고, 글자를 키우면 줄바꿈해 가로로 넘치지 않는다', () => {
    renderInRouter(<PublicHeader />);

    const header = screen.getByRole('banner');
    // 컨테이너가 box-content라 min-h는 내용 높이다. 모바일은 로고(30)가 낮아 최소 38+위아래 10=58로 받치고,
    // 데스크톱은 로고(36)+위아래 18=72라 최소 높이가 필요 없다.
    expect(header).toHaveClass('max-xl:min-h-9.5', 'py-2.5', 'xl:py-4.5');
    expect(header.className).not.toMatch(/(^|\s)(xl:)?min-h-/);
    expect(header.className).not.toMatch(/(^|\s)(xl:)?h-/);
    expect(header).toHaveClass('flex-wrap', 'gap-y-2');
    const nav = screen.getByRole('navigation', { name: '처음 화면 메뉴' });
    expect(nav).toHaveClass('flex-wrap', 'justify-end', 'ml-auto', 'gap-x-6', 'gap-y-2');
    expect(screen.getByRole('img', { name: '내일의 장' })).toHaveClass('shrink-0');
  });
});
