import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import { LANDING_LOGGED_OUT_MESSAGE, LandingPage } from './LandingPage';

function hrefsOf(name: string | RegExp) {
  return screen.getAllByRole('link', { name }).map((link) => link.getAttribute('href'));
}

describe('LandingPage(SCR-001)', () => {
  it('소비자 시작 버튼은 모두 /login 으로 가고, 기업 서비스로 가는 길은 헤더 링크와 바닥글 링크뿐이며 둘 다 기업 온보딩(/biz)으로 간다(ROC-310·318·333, 화면 흐름도 §2-1)', () => {
    renderInRouter(<LandingPage />);

    // 히어로(데스크톱)와 모바일 하단 고정 버튼. "어떤 방식으로 시작할까요?" 섹션의 소비자 카드는 없다.
    expect(hrefsOf(/^가상 쇼핑 시작/)).toEqual(['/login', '/login']);
    // 헤더의 "시작하기"는 로그인과 목적지가 같아 ROC-318에서 뺐다. 로그인 링크는 헤더에 하나다.
    expect(screen.queryByRole('link', { name: '시작하기' })).not.toBeInTheDocument();
    expect(hrefsOf('로그인')).toEqual(['/login']);
    expect(screen.queryByRole('link', { name: /^기업 서비스 시작/ })).not.toBeInTheDocument();

    const header = screen.getByRole('banner');
    const footer = screen.getByRole('contentinfo');
    expect(within(header).getByRole('link', { name: '기업용 서비스' })).toHaveAttribute(
      'href',
      '/biz',
    );
    expect(within(footer).getByRole('link', { name: '기업용 서비스' })).toHaveAttribute(
      'href',
      '/biz',
    );
    // 히어로의 "기업용 서비스 →" 링크는 지웠다.
    expect(hrefsOf(/기업용 서비스/)).toEqual(['/biz', '/biz']);
    expect(screen.queryByText(/기업용 서비스 →/)).not.toBeInTheDocument();
    // 기업 소개 띠의 "이미 회원이에요 · 기업 로그인 ›" 링크는 사용자 요청으로 지웠다.
    expect(screen.queryByText(/이미 회원이에요/)).not.toBeInTheDocument();
  });

  it('ROC-310: "어떤 방식으로 시작할까요?" 섹션(소비자·기업 시작 카드)을 두지 않는다', () => {
    renderInRouter(<LandingPage />);

    expect(screen.queryByText(/어떤 방식으로 시작할까요/)).not.toBeInTheDocument();
    expect(screen.queryByText('소비자로 시작하기')).not.toBeInTheDocument();
    expect(screen.queryByText('기업으로 시작하기')).not.toBeInTheDocument();
  });

  it('ROC-310: 기업 소개 띠는 남기고(데스크톱·모바일 모두) 그 안에는 진입 링크를 두지 않는다', () => {
    renderInRouter(<LandingPage />);

    const titles = screen.getAllByRole('heading', { level: 2, name: /기업이라면/ });
    expect(titles).toHaveLength(2);
    for (const title of titles) {
      const band = title.closest('section');
      expect(band).not.toBeNull();
      expect(within(band as HTMLElement).queryAllByRole('link')).toHaveLength(0);
    }
  });

  it('ROC-254: 바닥글의 이용약관·개인정보 처리방침은 /terms·/privacy로 가고, 모바일에서도 바닥글이 보인다', () => {
    renderInRouter(<LandingPage />);

    const footer = screen.getByRole('contentinfo');
    expect(within(footer).getByRole('link', { name: '이용약관' })).toHaveAttribute(
      'href',
      '/terms',
    );
    expect(within(footer).getByRole('link', { name: '개인정보 처리방침' })).toHaveAttribute(
      'href',
      '/privacy',
    );
    expect(within(footer).getByText('운영 문의')).toBeInTheDocument();
    // 데스크톱 전용(hidden xl:block)이던 바닥글을 모든 너비에서 보인다(Figma 모바일 620:3663).
    expect(footer).not.toHaveClass('hidden');
    expect(footer.className).not.toMatch(/hidden|xl:block/);
  });

  it('ROC-318: 헤더 우측은 기업용 서비스·로그인 링크 두 개이고, 상품 월드컵 글자가 없다', () => {
    renderInRouter(<LandingPage />);

    const header = screen.getByRole('banner');
    const nav = within(header).getByRole('navigation', { name: '처음 화면 메뉴' });
    expect(
      within(nav)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['기업용 서비스', '로그인']);
    expect(within(header).queryByText('상품 월드컵')).not.toBeInTheDocument();
  });

  it('ROC-321: 월드컵 단계 설명은 특정 질문이 아닌 범용 문구다(데스크톱·모바일)', () => {
    renderInRouter(<LandingPage />);

    expect(
      screen.getByText('두 상품 중 마음에 드는 쪽을 골라 주세요. 작은 선택이 큰 신호가 돼요.'),
    ).toBeInTheDocument();
    expect(screen.getByText('두 상품 중 마음에 드는 쪽 고르기')).toBeInTheDocument();
    expect(screen.queryByText(/더 나왔으면/)).not.toBeInTheDocument();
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
