import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import { BizOnboardingPage } from './BizOnboardingPage';
import { FAQS, SECTION_IDS } from './onboardingContent';

// TC 시나리오 없음: ROC-333 — 기업 온보딩(/biz)에서 주요 링크 목적지, 로그인한 기업의 헤더 버튼 교체, 리포트 앵커, 예시 데이터 표기를 확인한다

afterEach(() => {
  vi.unstubAllGlobals();
});

function hrefsOf(name: string | RegExp, container: HTMLElement = document.body) {
  return within(container)
    .getAllByRole('link', { name })
    .map((link) => link.getAttribute('href'));
}

/** jsdom에는 matchMedia가 없다. 데스크톱 너비인지 여부만 답한다. */
function stubDesktopWidth(isDesktop: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: isDesktop,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

describe('BizOnboardingPage(SCR-037)', () => {
  it('ROC-333: 로그인 폼 없이 서비스 소개만 보인다(입력칸·비밀번호 칸이 없다)', () => {
    renderInRouter(<BizOnboardingPage />);

    expect(
      screen.getByRole('heading', { level: 1, name: '출시는 감이 아니라, 반응으로 정합니다.' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(document.querySelector('input, textarea, select')).toBeNull();
  });

  it('ROC-333: 비로그인 헤더 — 로고는 /biz, 소비자 서비스는 /, 로그인·시작하기는 /biz/login 으로 간다', () => {
    renderInRouter(<BizOnboardingPage />);

    const header = screen.getByRole('banner');
    expect(within(header).getByText('비즈니스')).toBeInTheDocument();
    expect(hrefsOf('내일의 장', header)).toEqual(['/biz']);
    expect(hrefsOf('소비자 서비스', header)).toEqual(['/']);
    expect(hrefsOf('로그인', header)).toEqual(['/biz/login']);
    expect(hrefsOf('시작하기', header)).toEqual(['/biz/login']);
    expect(within(header).queryByRole('link', { name: '관리자 페이지로' })).not.toBeInTheDocument();
  });

  it('ROC-333: 헤더 앵커 메뉴는 서비스·진행 방식·리포트·자주 묻는 질문 구역을 가리키고 그 구역이 실제로 있다', () => {
    renderInRouter(<BizOnboardingPage />);

    const nav = screen.getByRole('navigation', { name: '기업 온보딩 메뉴' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual([
      '서비스',
      '진행 방식',
      '리포트',
      '자주 묻는 질문',
    ]);
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      `#${SECTION_IDS.service}`,
      `#${SECTION_IDS.process}`,
      `#${SECTION_IDS.report}`,
      `#${SECTION_IDS.faq}`,
    ]);
    for (const id of Object.values(SECTION_IDS)) {
      expect(document.getElementById(id)).not.toBeNull();
    }
  });

  it('ROC-333: "테스트 상품 등록하기"는 첫 화면·가입 안내 띠 모두 /biz/login, "리포트 구성 보기"는 같은 페이지 리포트 구역으로 간다', () => {
    renderInRouter(<BizOnboardingPage />);

    expect(hrefsOf('테스트 상품 등록하기')).toEqual(['/biz/login', '/biz/login']);
    const reportLink = screen.getByRole('link', { name: /^리포트 구성 보기/ });
    expect(reportLink).toHaveAttribute('href', `#${SECTION_IDS.report}`);
    const reportSection = document.getElementById(SECTION_IDS.report);
    expect(reportSection).not.toBeNull();
    expect(
      within(reportSection as HTMLElement).getByRole('heading', {
        level: 2,
        name: '숫자만 주지 않고, 근거와 다음 행동까지',
      }),
    ).toBeInTheDocument();
  });

  it('ROC-333: 가입 안내 띠의 로그인·테스트 상품 등록하기는 /biz/login 으로 간다(가입은 로그인 화면의 링크로 이어진다)', () => {
    renderInRouter(<BizOnboardingPage />);

    const band = screen
      .getByRole('heading', { level: 2, name: '첫 테스트 상품을 올려 보세요' })
      .closest('section');
    expect(band).not.toBeNull();
    const links = within(band as HTMLElement).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual(['로그인', '테스트 상품 등록하기']);
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/biz/login', '/biz/login']);
    // 가입 화면(/biz/signup)으로 바로 가는 링크는 없다.
    expect(document.querySelector('a[href="/biz/signup"]')).toBeNull();
  });

  it('ROC-333: 바닥글은 이용약관·개인정보 처리방침·소비자 서비스 링크와 운영 문의 글자를 둔다', () => {
    renderInRouter(<BizOnboardingPage />);

    const footer = screen.getByRole('contentinfo');
    expect(hrefsOf('이용약관', footer)).toEqual(['/terms']);
    expect(hrefsOf('개인정보 처리방침', footer)).toEqual(['/privacy']);
    expect(hrefsOf('소비자 서비스', footer)).toEqual(['/']);
    expect(within(footer).getByText('운영 문의')).toBeInTheDocument();
    expect(footer).toHaveTextContent('© 2026 내일의 장 · 가상 쇼핑 실험 서비스');
  });

  it('ROC-333: 화면의 수치·문구는 예시이고 첫 화면 리포트 카드에 "예시 데이터"를 정확히 두 곳(카드 부제·히트맵 머리)에 표기한다', () => {
    renderInRouter(<BizOnboardingPage />);

    const hero = screen.getByRole('heading', { level: 1 }).closest('section') as HTMLElement;
    // 카드 부제 "테스트 14일차 · 예시 데이터"와, 히트맵 머리 줄 오른쪽의 "예시 데이터" 글자 하나씩이다.
    expect(within(hero).getAllByText(/예시 데이터/)).toHaveLength(2);
    expect(within(hero).getByText('테스트 14일차 · 예시 데이터')).toBeInTheDocument();
    expect(within(hero).getAllByText('예시 데이터')).toHaveLength(1);
    // 다른 구역의 예시 카드에는 Figma에도 표기가 없다.
    const rest = document.querySelectorAll('main > section:not(:first-child)');
    for (const section of rest) {
      expect(within(section as HTMLElement).queryByText(/예시 데이터/)).not.toBeInTheDocument();
    }
  });

  it('ROC-333: 예시 부품(입력칸·버튼 그림)은 화면 읽기 프로그램에 숨겨 눌리는 버튼이 늘어나지 않는다', () => {
    renderInRouter(<BizOnboardingPage />);

    // 진행 방식 카드 안의 "초안 적용"·"진열 승인" 같은 버튼 모양은 장식이다.
    expect(screen.queryByRole('button', { name: '초안 적용' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '진열 승인' })).not.toBeInTheDocument();
    const process = document.getElementById(SECTION_IDS.process) as HTMLElement;
    for (const step of within(process).getAllByRole('listitem')) {
      expect(step.querySelector('[aria-hidden="true"]')).not.toBeNull();
    }
  });
});

describe('BizOnboardingPage 로그인한 기업(SCR-037)', () => {
  it('ROC-333: 헤더의 로그인·시작하기 대신 "관리자 페이지로"(/biz/admin) 하나만 보이고 본문은 그대로다', () => {
    renderInRouter(<BizOnboardingPage isCompanySignedIn />);

    const header = screen.getByRole('banner');
    expect(hrefsOf('관리자 페이지로', header)).toEqual(['/biz/admin']);
    expect(within(header).queryByRole('link', { name: '로그인' })).not.toBeInTheDocument();
    expect(within(header).queryByRole('link', { name: '시작하기' })).not.toBeInTheDocument();
    // 소비자 서비스 링크와 앵커 메뉴는 남는다.
    expect(hrefsOf('소비자 서비스', header)).toEqual(['/']);
    expect(
      within(header).getByRole('navigation', { name: '기업 온보딩 메뉴' }),
    ).toBeInTheDocument();
    // 온보딩 본문(첫 화면·가입 안내 띠)은 그대로 보인다.
    expect(
      screen.getByRole('heading', { level: 1, name: '출시는 감이 아니라, 반응으로 정합니다.' }),
    ).toBeInTheDocument();
    expect(hrefsOf('테스트 상품 등록하기')).toEqual(['/biz/login', '/biz/login']);
  });
});

describe('BizOnboardingPage 세션 복원 중(SCR-037)', () => {
  it('ROC-333: 복원 중에는 헤더 오른쪽에 로그인·시작하기·관리자 페이지로 링크를 그리지 않고 보이지 않는 빈 자리만 둔다', () => {
    renderInRouter(<BizOnboardingPage isAuthPending />);

    const header = screen.getByRole('banner');
    for (const name of ['로그인', '시작하기', '관리자 페이지로']) {
      expect(within(header).queryByRole('link', { name })).not.toBeInTheDocument();
    }
    // 빈 자리는 비로그인 헤더와 같은 크기를 차지하지만 숨겨져 읽히지 않는다(깜빡임 방지).
    const placeholder = header.querySelector('span.invisible[aria-hidden="true"]');
    expect(placeholder).not.toBeNull();
    // 로고·앵커 메뉴·소비자 서비스·메뉴 버튼은 그대로다.
    expect(hrefsOf('소비자 서비스', header)).toEqual(['/']);
    expect(
      within(header).getByRole('navigation', { name: '기업 온보딩 메뉴' }),
    ).toBeInTheDocument();
    expect(within(header).getByRole('button', { name: '메뉴' })).toBeInTheDocument();
    // 본문은 그대로 보인다.
    expect(hrefsOf('테스트 상품 등록하기')).toEqual(['/biz/login', '/biz/login']);
  });

  it('ROC-333: 복원이 끝나면 실제 링크로 바뀌고 빈 자리는 사라진다', () => {
    const { rerender } = renderInRouter(<BizOnboardingPage isAuthPending />);
    const header = screen.getByRole('banner');
    // 가입 안내 띠의 "로그인" 링크는 복원 중에도 있어, 헤더 안에서만 확인한다.
    expect(within(header).queryByRole('link', { name: '로그인' })).not.toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <BizOnboardingPage isCompanySignedIn />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: '관리자 페이지로' })).toHaveAttribute(
      'href',
      '/biz/admin',
    );
    expect(document.querySelector('header span.invisible')).toBeNull();
  });
});

describe('BizOnboardingPage 모바일 메뉴(SCR-037)', () => {
  it('ROC-333: 메뉴 버튼을 누르면 앵커 메뉴와 소비자 서비스가 펼쳐지고, 앵커를 고르거나 Escape를 누르면 접힌다', async () => {
    const user = userEvent.setup();
    renderInRouter(<BizOnboardingPage />);

    const menuButton = screen.getByRole('button', { name: '메뉴' });
    expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    // 접힌 동안 펼침 메뉴는 없다(앵커 메뉴는 데스크톱 한 벌뿐).
    expect(screen.getAllByRole('navigation', { name: '기업 온보딩 메뉴' })).toHaveLength(1);

    await user.click(menuButton);
    expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    const navs = screen.getAllByRole('navigation', { name: '기업 온보딩 메뉴' });
    expect(navs).toHaveLength(2);
    expect(
      within(navs[1])
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['서비스', '진행 방식', '리포트', '자주 묻는 질문', '소비자 서비스']);

    await user.click(within(navs[1]).getByRole('link', { name: '리포트' }));
    expect(menuButton).toHaveAttribute('aria-expanded', 'false');

    await user.click(menuButton);
    await user.keyboard('{Escape}');
    expect(menuButton).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('BizOnboardingPage 자주 묻는 질문(SCR-037)', () => {
  it('ROC-333: 모바일 너비에서는 질문을 눌러 답을 펼치고 접는다', async () => {
    stubDesktopWidth(false);
    const user = userEvent.setup();
    renderInRouter(<BizOnboardingPage />);

    const faq = document.getElementById(SECTION_IDS.faq) as HTMLElement;
    const [first] = FAQS;
    const toggle = within(faq).getByRole('button', { name: new RegExp(first.question) });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(within(faq).queryByText(first.answer)).not.toBeVisible();

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(within(faq).getByText(first.answer)).toBeVisible();

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(within(faq).queryByText(first.answer)).not.toBeVisible();
  });

  it('ROC-333: 데스크톱 너비에서는 질문과 답 네 쌍을 모두 펼쳐 보이고 누르는 버튼은 없다', () => {
    stubDesktopWidth(true);
    renderInRouter(<BizOnboardingPage />);

    const faq = document.getElementById(SECTION_IDS.faq) as HTMLElement;
    expect(within(faq).queryByRole('button')).not.toBeInTheDocument();
    for (const { question, answer } of FAQS) {
      expect(within(faq).getByRole('heading', { level: 3, name: question })).toBeInTheDocument();
      expect(within(faq).getByText(answer)).toBeVisible();
    }
  });
});
