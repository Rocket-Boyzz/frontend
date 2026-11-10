import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import { LANDING_LOGGED_OUT_MESSAGE, LandingPage } from './LandingPage';

function hrefsOf(name: string | RegExp) {
  return screen.getAllByRole('link', { name }).map((link) => link.getAttribute('href'));
}

describe('LandingPage(SCR-001)', () => {
  it('소비자 시작 버튼은 모두 /login, 기업 서비스 버튼은 모두 /biz/login 으로 간다(화면 흐름도 §2-1)', () => {
    renderInRouter(<LandingPage />);

    expect(hrefsOf(/^가상 쇼핑 시작/)).toEqual(['/login', '/login', '/login']);
    expect(hrefsOf('시작하기')).toEqual(['/login']);
    expect(hrefsOf('로그인')).toEqual(['/login']);
    expect(hrefsOf(/^기업 서비스 시작/)).toEqual(['/biz/login', '/biz/login', '/biz/login']);
    expect(hrefsOf(/기업용 서비스/)).toEqual(['/biz/login', '/biz/login', '/biz/login']);
    // 기업 소개 띠의 "이미 회원이에요 · 기업 로그인 ›" 링크는 사용자 요청으로 지웠다.
    expect(screen.queryByText(/이미 회원이에요/)).not.toBeInTheDocument();
  });

  it('운영자 진입 경로를 두지 않는다', () => {
    renderInRouter(<LandingPage />);

    for (const link of screen.getAllByRole('link')) {
      expect(link.getAttribute('href')).not.toMatch(/^\/admin/);
    }
  });

  it('기본으로는 Toast를 띄우지 않고, 로그아웃 직후면 로그아웃 문구를 띄운다', () => {
    const { unmount } = renderInRouter(<LandingPage />);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    unmount();

    renderInRouter(<LandingPage showLoggedOutToast />);
    const status = screen.getByRole('status');
    expect(within(status).getByText(LANDING_LOGGED_OUT_MESSAGE)).toBeInTheDocument();
    // 모바일은 하단 고정 버튼 위(아래 100px), 데스크톱은 아래 48px(201:3923·201:3795).
    expect(status).toHaveClass('bottom-25', 'xl:bottom-12');
  });
});
