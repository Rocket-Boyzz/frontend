import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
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

  it('ROC-310: 기업용 서비스 버튼은 모바일에서도 보이고, 시작하기(primary)와 모양이 다른 작은 기본 버튼이다', () => {
    renderInRouter(<PublicHeader />);

    const biz = screen.getByRole('link', { name: '기업용 서비스' });
    // 모바일 숨김 클래스(hidden·max-xl:hidden)가 없다.
    expect(biz.className).not.toMatch(/hidden/);
    // Button size=sm(36px), style=default(흰 바탕 + 테두리).
    expect(biz).toHaveClass('h-9', 'border', 'bg-surface');
    expect(biz).not.toHaveClass('bg-primary');
    expect(screen.getByRole('link', { name: '시작하기' })).toHaveClass('bg-primary');
  });

  it('ROC-310: 헤더 높이는 모바일 58px·데스크톱 72px로 고정해 36px 버튼이 있어도 한 줄을 유지한다', () => {
    renderInRouter(<PublicHeader />);

    expect(screen.getByRole('banner')).toHaveClass('h-14.5', 'xl:h-18');
  });
});
