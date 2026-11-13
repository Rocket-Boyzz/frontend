import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import type { LegalDocument } from './legalDocument';
import { LEGAL_CONTACT_EMAIL, LEGAL_EFFECTIVE_DATE } from './legalContact';
import { LegalPage } from './LegalPage';
import { PRIVACY_DOCUMENT } from './privacyContent';
import { TERMS_DOCUMENT } from './termsContent';

const scrollToMock = vi.fn();

beforeEach(() => {
  // jsdom은 요소의 scrollTo를 구현하지 않는다. 문서 상자 안 이동을 호출 여부로 확인한다.
  Element.prototype.scrollTo = scrollToMock as unknown as Element['scrollTo'];
});

afterEach(() => {
  scrollToMock.mockClear();
});

function articleHeadingTexts(): string[] {
  return screen
    .getAllByRole('heading', { level: 2 })
    .map((heading) => heading.textContent ?? '')
    .filter((text) => text !== '목차');
}

/** 확정 문서에는 "[확인 필요]"가 남지 않으므로, 강조 기능은 이 임시 문서로 확인한다. */
const PENDING_DOCUMENT: LegalDocument = {
  screenId: 'SCR-TEST',
  title: '개인정보 처리방침',
  effectiveDate: '시행일 [확인 필요]',
  intro: '소개',
  sections: [
    {
      id: 'pending-1',
      title: '1. 임시 조항',
      blocks: [
        { type: 'paragraph', text: '문단 [확인 필요]' },
        { type: 'list', items: ['목록 [확인 필요: 설명]'] },
        {
          type: 'table',
          columns: [{ label: '구분' }, { label: '내용' }],
          rows: [['표', '[확인 필요: 리전]']],
        },
      ],
    },
  ],
};

describe('LegalPage 개인정보 처리방침(SCR-035)', () => {
  it('ROC-254: 제목과 모든 조항 제목, 수집 항목 표 내용을 그린다', () => {
    renderInRouter(<LegalPage content={PRIVACY_DOCUMENT} />);

    expect(
      screen.getByRole('heading', { level: 1, name: '개인정보 처리방침' }),
    ).toBeInTheDocument();
    expect(articleHeadingTexts()).toEqual(
      PRIVACY_DOCUMENT.sections.map((section) => section.title),
    );
    expect(articleHeadingTexts()).toHaveLength(11);
    expect(
      screen.getByText('소셜 로그인 제공자(카카오·네이버·Google), 소셜 회원 식별자'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('실제 결제와 배송이 없으므로 결제 수단, 배송지, 전화번호는 받지 않습니다.'),
    ).toBeInTheDocument();
  });

  it('ROC-254: 두 탭은 /privacy·/terms로 가고 지금 문서의 탭이 현재 위치로 표시된다', () => {
    renderInRouter(<LegalPage content={PRIVACY_DOCUMENT} />);

    const tabs = within(screen.getByRole('navigation', { name: '약관 종류' }));
    const privacyTab = tabs.getByRole('link', { name: '개인정보 처리방침' });
    const termsTab = tabs.getByRole('link', { name: '이용약관' });
    expect(privacyTab).toHaveAttribute('href', '/privacy');
    expect(privacyTab).toHaveAttribute('aria-current', 'page');
    expect(termsTab).toHaveAttribute('href', '/terms');
    expect(termsTab).not.toHaveAttribute('aria-current');
  });

  it('ROC-254: [확인 필요]는 문구 그대로 point 색 굵은 글씨로 표시한다', () => {
    renderInRouter(<LegalPage content={PENDING_DOCUMENT} />);

    const pendings = screen.getAllByText(/^\[확인 필요/);
    expect(pendings).toHaveLength(4);
    for (const pending of pendings) {
      expect(pending).toHaveClass('font-bold', 'text-warn-ink');
    }
    expect(screen.getByText('[확인 필요: 리전]')).toBeInTheDocument();
    // 시행일 줄은 글자는 일반, [확인 필요]만 강조한다.
    expect(screen.getByTestId('legal-effective-date')).toHaveTextContent('시행일 [확인 필요]');
  });

  it('ROC-311: 시행일을 채웠고 [확인 필요]가 남지 않으며 이메일 문의 연락처를 보인다', () => {
    renderInRouter(<LegalPage content={PRIVACY_DOCUMENT} />);

    expect(screen.getByTestId('legal-effective-date')).toHaveTextContent(
      `시행일 ${LEGAL_EFFECTIVE_DATE}`,
    );
    expect(LEGAL_EFFECTIVE_DATE).toBe('2026년 11월 13일');
    expect(screen.queryByText(/확인 필요/)).not.toBeInTheDocument();
    expect(screen.getByText('내일의 장 운영팀')).toBeInTheDocument();
    expect(LEGAL_CONTACT_EMAIL).toBe('naeilmarket.team@gmail.com');
    expect(screen.getByText(LEGAL_CONTACT_EMAIL)).toBeInTheDocument();
    expect(screen.getByText(/^회원 탈퇴는 .*에 처리합니다/)).toHaveTextContent(
      '영업일 기준 7일 안',
    );
    expect(screen.queryByText(/즉시|국외로 옮겨지지 않|복구할 수 없/)).not.toBeInTheDocument();
    expect(screen.queryByText('전화')).not.toBeInTheDocument();
    expect(screen.getAllByText('대한민국(서울 리전)')).toHaveLength(1);
    expect(screen.queryByText(/마이페이지의 ‘내 정보 수정’/)).not.toBeInTheDocument();
  });

  it('ROC-254: 목차 항목을 누르면 문서 상자 안에서 그 조항으로 이동하고 현재 항목이 바뀐다', () => {
    renderInRouter(<LegalPage content={PRIVACY_DOCUMENT} />);

    const toc = within(screen.getByRole('navigation', { name: '목차' }));
    expect(toc.getAllByRole('link')).toHaveLength(11);
    expect(toc.getByRole('link', { name: '1. 개인정보의 처리 목적' })).toHaveAttribute(
      'aria-current',
      'location',
    );

    const target = toc.getByRole('link', { name: '6. 개인정보 처리의 위탁 및 국외 이전' });
    fireEvent.click(target);

    expect(scrollToMock).toHaveBeenCalledTimes(1);
    expect(target).toHaveAttribute('aria-current', 'location');
    expect(toc.getByRole('link', { name: '1. 개인정보의 처리 목적' })).not.toHaveAttribute(
      'aria-current',
    );
    // 주소(해시)는 바꾸지 않는다. 링크의 기본 이동은 막는다.
    expect(window.location.hash).toBe('');
  });

  it('ROC-254: 스크롤하면 상자 위쪽에 닿은 조항이 목차의 현재 항목이 된다', () => {
    renderInRouter(<LegalPage content={PRIVACY_DOCUMENT} />);
    const box = screen.getByRole('region', { name: '개인정보 처리방침 본문' });
    // 네 번째 조항(4. 개인정보의 파기)까지 상자 위쪽을 지나간 상태를 흉내 낸다.
    PRIVACY_DOCUMENT.sections.forEach((section, index) => {
      const element = document.getElementById(section.id)!;
      element.getBoundingClientRect = () => ({ top: (index - 3) * 100 }) as DOMRect;
    });
    box.getBoundingClientRect = () => ({ top: 0 }) as DOMRect;

    act(() => {
      fireEvent.scroll(box);
    });

    const toc = within(screen.getByRole('navigation', { name: '목차' }));
    expect(toc.getByRole('link', { name: '4. 개인정보의 파기' })).toHaveAttribute(
      'aria-current',
      'location',
    );
  });

  it('ROC-254: 목차로 이동한 뒤에는 누른 항목을 유지하고, 사용자가 직접 스크롤하면 위치대로 바뀐다', () => {
    renderInRouter(<LegalPage content={PRIVACY_DOCUMENT} />);
    const box = screen.getByRole('region', { name: '개인정보 처리방침 본문' });
    // 모든 조항이 상자 위쪽을 지나간 상태(맨 아래)라서 위치만 보면 마지막 조항이 현재 항목이다.
    PRIVACY_DOCUMENT.sections.forEach((section, index) => {
      const element = document.getElementById(section.id)!;
      element.getBoundingClientRect = () => ({ top: -1000 + index }) as DOMRect;
    });
    box.getBoundingClientRect = () => ({ top: 0 }) as DOMRect;
    const toc = within(screen.getByRole('navigation', { name: '목차' }));
    const lastItem = toc.getByRole('link', { name: '11. 처리방침의 변경' });
    const clickedItem = toc.getByRole('link', { name: '10. 개인정보 보호책임자' });

    fireEvent.click(clickedItem);
    act(() => {
      fireEvent.scroll(box);
    });
    expect(clickedItem).toHaveAttribute('aria-current', 'location');

    fireEvent.wheel(box);
    act(() => {
      fireEvent.scroll(box);
    });
    expect(lastItem).toHaveAttribute('aria-current', 'location');
    expect(clickedItem).not.toHaveAttribute('aria-current');
  });

  it('ROC-254: 모바일에서 숨기는 표 머리글 행도 스크린리더에는 읽히도록 display:none이 아닌 sr-only로 가린다', () => {
    renderInRouter(<LegalPage content={PRIVACY_DOCUMENT} />);

    const [headerRow] = screen.getAllByRole('row');
    expect(
      within(headerRow)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual(['구분', '항목', '수집 방법']);
    expect(headerRow).toHaveClass('sr-only', 'xl:not-sr-only', 'xl:flex');
    expect(headerRow).not.toHaveClass('hidden');
  });

  it('ROC-254: 문서 상자만 세로로 스크롤되고 한 줄 바닥글에 링크가 있다', () => {
    renderInRouter(<LegalPage content={PRIVACY_DOCUMENT} />);

    expect(screen.getByRole('region', { name: '개인정보 처리방침 본문' })).toHaveClass(
      'overflow-y-auto',
    );
    const footer = screen.getByRole('contentinfo');
    expect(footer).toHaveTextContent('© 2026 내일의 장 · 가상 쇼핑 실험 서비스');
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
  });
});

describe('LegalPage 공통 상단(SCR-035·036)', () => {
  it.each([
    ['개인정보 처리방침', PRIVACY_DOCUMENT],
    ['이용약관', TERMS_DOCUMENT],
  ])(
    'ROC-318·333: %s 화면의 상단 우측은 기업용 서비스(/biz)·로그인 링크 두 개뿐이다',
    (_title, document) => {
      renderInRouter(<LegalPage content={document} />);

      const header = screen.getByRole('banner');
      const nav = within(header).getByRole('navigation', { name: '처음 화면 메뉴' });
      const links = within(nav).getAllByRole('link');
      expect(links.map((link) => link.textContent)).toEqual(['기업용 서비스', '로그인']);
      expect(links.map((link) => link.getAttribute('href'))).toEqual(['/biz', '/login']);
      expect(within(header).queryByText('상품 월드컵')).not.toBeInTheDocument();
      expect(within(header).queryByRole('link', { name: '시작하기' })).not.toBeInTheDocument();
    },
  );
});

describe('LegalPage 이용약관(SCR-036)', () => {
  it('ROC-254: 제목과 제1조~부칙 조항, 안내 상자를 그리고 이용약관 탭이 현재 위치다', () => {
    renderInRouter(<LegalPage content={TERMS_DOCUMENT} />);

    expect(screen.getByRole('heading', { level: 1, name: '이용약관' })).toBeInTheDocument();
    expect(articleHeadingTexts()).toEqual([
      '제1조 목적',
      '제2조 정의',
      '제3조 서비스 내용',
      '제4조 회원 가입과 탈퇴',
      '제5조 이용자의 의무',
      '제6조 서비스의 변경과 중단',
      '제7조 책임의 제한',
      '제8조 문의',
      '부칙',
    ]);
    expect(
      screen.getByText(
        '실제 결제와 배송은 일어나지 않습니다. 화면의 가격·결제·주문은 모두 가상이며, 돈이 청구되거나 상품이 배송되지 않습니다.',
      ),
    ).toBeInTheDocument();
    const tabs = within(screen.getByRole('navigation', { name: '약관 종류' }));
    expect(tabs.getByRole('link', { name: '이용약관' })).toHaveAttribute('aria-current', 'page');
  });

  it('ROC-311: 시행일·문의 이메일·탈퇴 방법을 채웠고 [확인 필요]가 남지 않는다', () => {
    renderInRouter(<LegalPage content={TERMS_DOCUMENT} />);

    expect(screen.getByTestId('legal-effective-date')).toHaveTextContent(
      `시행일 ${LEGAL_EFFECTIVE_DATE}`,
    );
    expect(
      screen.getByText(`이 약관은 ${LEGAL_EFFECTIVE_DATE}부터 시행합니다.`),
    ).toBeInTheDocument();
    expect(screen.getByText(`서비스 이용에 관한 문의: ${LEGAL_CONTACT_EMAIL}`)).toBeInTheDocument();
    // 즉시 처리가 아니라 처리 기한이 있고, 기업은 정지, 소비자는 탈퇴 상태로 처리한다.
    const withdrawal = screen.getByText(/^탈퇴는 .*로 요청하면 .*에 처리합니다/);
    expect(withdrawal).toHaveTextContent(LEGAL_CONTACT_EMAIL);
    expect(withdrawal).toHaveTextContent('영업일 기준 7일 안');
    expect(
      screen.getByText(/기업 회원의 탈퇴 요청은 계정 이용을 정지하는 방식/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/즉시/)).not.toBeInTheDocument();
    expect(screen.queryByText(/개인을 알아볼 수 없는 통계/)).not.toBeInTheDocument();
    expect(screen.queryByText(/확인 필요/)).not.toBeInTheDocument();
  });
});
