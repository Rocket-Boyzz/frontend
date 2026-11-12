import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import { buttonClassName } from '../ui';
import { PublicHeader } from './PublicHeader';

describe('PublicHeader(랜딩 SCR-001·약관 SCR-035·036 공통 상단)', () => {
  it('ROC-310: 로그인 옆에 "기업용 서비스" 작은 버튼이 있고 /biz/login 으로 간다', () => {
    renderInRouter(<PublicHeader />);

    const nav = screen.getByRole('navigation', { name: '처음 화면 메뉴' });
    const links = within(nav).getAllByRole('link');
    const names = links.map((link) => link.textContent);
    const bizIndex = names.indexOf('기업용 서비스');
    expect(bizIndex).toBeGreaterThanOrEqual(0);
    // 로그인 바로 앞(로고 · 기업용 서비스 · 로그인)에 있다.
    expect(names[bizIndex + 1]).toBe('로그인');
    expect(links[bizIndex]).toHaveAttribute('href', '/biz/login');
  });

  // jsdom은 레이아웃을 잴 수 없어 아래 두 테스트는 클래스로 확인한다. 실제 높이·한 줄·글자 확대는 브라우저에서 확인한다.
  it('ROC-310: 기업용 서비스 버튼은 모바일에서도 보이고, 시작하기(primary)와 모양이 다른 작은 기본 버튼이다', () => {
    renderInRouter(<PublicHeader />);

    const biz = screen.getByRole('link', { name: '기업용 서비스' });
    // Button size=sm, style=default(흰 바탕 + 테두리) 그대로이고, 모바일 숨김 클래스(hidden·max-xl:hidden)를 더하지 않는다.
    expect(biz.className).toBe(buttonClassName({ size: 'sm' }));
    expect(biz.className).not.toMatch(/hidden/);
    expect(screen.getByRole('link', { name: '시작하기' })).toHaveClass('bg-primary');
  });

  it('ROC-310: 헤더 높이는 최소 높이(모바일 58·데스크톱 72)만 정하고, 글자를 키우면 줄바꿈해 가로로 넘치지 않는다', () => {
    renderInRouter(<PublicHeader />);

    const header = screen.getByRole('banner');
    // 컨테이너가 box-content라 min-h는 내용 높이다: 38+위아래 10=58, 36+위아래 18=72.
    expect(header).toHaveClass('min-h-9.5', 'py-2.5', 'xl:min-h-9', 'xl:py-4.5');
    expect(header.className).not.toMatch(/(^|\s)(xl:)?h-/);
    expect(header).toHaveClass('flex-wrap', 'gap-y-2');
    const nav = screen.getByRole('navigation', { name: '처음 화면 메뉴' });
    expect(nav).toHaveClass('flex-wrap', 'justify-end', 'ml-auto', 'gap-y-2');
    expect(screen.getByRole('img', { name: '내일의 장' })).toHaveClass('shrink-0');
  });
});
