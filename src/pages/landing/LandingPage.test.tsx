import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import { LANDING_LOGGED_OUT_MESSAGE, LandingPage } from './LandingPage';

function hrefsOf(name: string | RegExp) {
  return screen.getAllByRole('link', { name }).map((link) => link.getAttribute('href'));
}

// TC 시나리오 없음: ROC-332 — 랜딩 v4(소비자 온보딩) 구성·시작 버튼 목적지·바닥글 링크·예시 수치 표기. .feature가 아직 없어 단위 테스트로 확인한다.
describe('LandingPage(SCR-001, v4 소비자 온보딩)', () => {
  it('ROC-332: 소비자 시작 버튼은 모두 /login 으로 가고, 기업 서비스로 가는 길은 헤더 링크와 바닥글 링크뿐이며 둘 다 기업 온보딩(/biz)으로 간다', () => {
    renderInRouter(<LandingPage />);

    // 첫 화면의 큰 버튼과 모바일 하단 고정 버튼, 메가 푸터의 마지막 버튼.
    expect(hrefsOf('0원으로 쇼핑 시작')).toEqual(['/login', '/login']);
    expect(hrefsOf('지금 0원으로 지르기')).toEqual(['/login']);
    // 헤더의 "시작하기"는 로그인과 목적지가 같아 두지 않는다(ROC-318). 로그인 링크는 헤더에 하나다.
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
    expect(hrefsOf(/기업용 서비스/)).toEqual(['/biz', '/biz']);
  });

  it('ROC-332: 기업 소개 띠(FOR BUSINESS)와 기업 소개 문구가 없다', () => {
    renderInRouter(<LandingPage />);

    expect(screen.queryByText(/FOR BUSINESS/)).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /기업이라면/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/출시 전에 반응부터/)).not.toBeInTheDocument();
    expect(screen.queryByText(/반응 리포트/)).not.toBeInTheDocument();
    expect(screen.queryByText(/이미 회원이에요/)).not.toBeInTheDocument();
  });

  it('ROC-332: 핵심 메시지와 구역 구성이 v4 순서대로 있다', () => {
    renderInRouter(<LandingPage />);

    const title = screen.getByRole('heading', { level: 1 });
    expect(title).toHaveTextContent('사는 맛은 진짜,');
    expect(title).toHaveTextContent(/결제는\s*가짜\./);
    expect(screen.getByText('돈은 안 쓰고,', { exact: false })).toBeInTheDocument();
    expect(screen.getByText('가상 쇼핑 · 실제 결제 0원')).toBeInTheDocument();

    const sectionTitles = screen
      .getAllByRole('heading', { level: 2 })
      .map((heading) => heading.textContent);
    expect(sectionTitles).toEqual([
      '오늘 이걸 사는 이유는',
      '만족감은 챙기고,지출은 0원.',
      '시작은 30초면 충분해요.',
      '오늘은참지마세요.',
    ]);
    // 슬롯은 마지막 줄(최종 상태)이 읽힌다. 앞의 명분 줄은 꾸밈이라 숨긴다.
    expect(screen.getByText('어차피 0원이니까.')).toBeInTheDocument();
    expect(screen.getByText('월급날이니까.').closest('[aria-hidden="true"]')).not.toBeNull();
    expect(screen.getByText('어차피 0원이니까.').closest('[aria-hidden="true"]')).toBeNull();
  });

  it('ROC-332: 예시 수치(가계부)는 예시 데이터라고 알리고, 값은 화면 예시다', () => {
    renderInRouter(<LandingPage />);

    const ledger = screen.getByRole('group', { name: '11월 가계부 예시' });
    expect(within(ledger).getByText(/예시 데이터예요/)).toBeInTheDocument();
    expect(within(ledger).getByText('무지출 14일째')).toBeInTheDocument();
    expect(within(ledger).getByText('₩312,400')).toBeInTheDocument();
    // 도장은 1~14일 모두 찍힌 최종 상태, 14일만 살구색으로 채운다.
    const days = within(ledger).getAllByText('무지출', { selector: '[data-stamp]' });
    expect(days).toHaveLength(14);
    expect(days[13]).toHaveClass('bg-point');
    expect(days[0]).not.toHaveClass('bg-point');
  });

  it('ROC-332: 이용 방법 3장면은 키보드로 넘길 수 있는 영역이고 01 장면이 처음이다', () => {
    renderInRouter(<LandingPage />);

    const region = screen.getByRole('region', { name: /이용 방법 3장면/ });
    expect(region).toHaveAttribute('tabindex', '0');
    const panels = [...region.querySelectorAll<HTMLElement>('[data-panel]')];
    expect(panels.map((panel) => panel.dataset.panel)).toEqual(['01', '02', '03']);
    // 정적 최종 상태: 01 장면 오른쪽에 02 장면이 이어진다.
    expect(within(panels[0]).getByText('로그인하고', { exact: false })).toBeInTheDocument();
    expect(within(panels[1]).getByText('아이디어 상품')).toBeInTheDocument();
    expect(within(panels[2]).getByText('40,700원')).toBeInTheDocument();
  });

  it('ROC-332: 장면 속 로그인 버튼·상품 카드·주문 카드는 장식이라 누를 수 없고 읽히지도 않는다', () => {
    renderInRouter(<LandingPage />);

    // 소셜 로그인 버튼은 접근성 트리에서 빠진다(aria-hidden + inert).
    expect(screen.queryByRole('button', { name: /카카오로 계속하기/ })).not.toBeInTheDocument();
    const decors = document.querySelectorAll('[inert]');
    expect(decors.length).toBe(3);
    for (const decor of decors) {
      expect(decor).toHaveAttribute('aria-hidden', 'true');
    }
    // 장식 속 링크(상품 카드)는 페이지 링크 목록에 잡히지 않는다.
    for (const link of screen.getAllByRole('link')) {
      expect(link.getAttribute('href')).not.toMatch(/^\/products\//);
    }
  });

  it('ROC-254·332: 메가 푸터의 이용약관·개인정보 처리방침은 /terms·/privacy로 가고, 운영 문의는 글자뿐이며, 모든 너비에서 보인다', () => {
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
    expect(within(footer).getByRole('link', { name: '기업용 서비스' })).toHaveAttribute(
      'href',
      '/biz',
    );
    expect(within(footer).getByText('운영 문의')).toBeInTheDocument();
    expect(within(footer).queryByRole('link', { name: '운영 문의' })).not.toBeInTheDocument();
    expect(footer.className).not.toMatch(/(^|\s)hidden|xl:block/);
    expect(within(footer).getByText('결제는 가짜, 만족감은 진짜.')).toBeInTheDocument();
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
