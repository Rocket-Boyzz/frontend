import { act, fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MOCK_COMPANY_PRODUCTS } from '../dashboard/dashboardMocks';
import { MOCK_INSIGHT_STEP_MS } from '../insights/useMockInsightJob';
import { renderWithRoute, TEST_AUTH_STATES } from '../../test/renderWithRoute';

function tabs() {
  return within(screen.getByRole('group', { name: '기업 관리자 메뉴' }));
}

describe('ROC-53 기업 관리자 페이지 탭(/biz/admin)', () => {
  it('제목·안내와 세 탭을 보이고, 처음에는 상품·진열 요청 탭이다', () => {
    renderWithRoute('/biz/admin', TEST_AUTH_STATES.company);
    expect(
      screen.getByRole('heading', { level: 1, name: '기업 관리자 페이지' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/등록한 상품과 그 데이터만 보입니다/)).toBeInTheDocument();
    expect(tabs().getByRole('button', { name: '상품·진열 요청' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(tabs().getByRole('button', { name: '수요 검증 대시보드' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(tabs().getByRole('button', { name: 'AI 인사이트' })).toBeInTheDocument();
  });

  it('모바일은 위쪽 여백 16·요소 간격 14, 탭 줄은 줄바꿈 대신 가로 스크롤(Figma 123:2363)', () => {
    renderWithRoute('/biz/admin', TEST_AUTH_STATES.company);
    expect(screen.getByRole('main')).toHaveClass('pt-4', 'gap-3.5', 'xl:pt-8', 'xl:gap-5');
    expect(screen.getByRole('group', { name: '기업 관리자 메뉴' })).toHaveClass(
      'overflow-x-auto',
      'scrollbar-none',
      'xl:flex-wrap',
    );
  });

  it('?tab=dashboard면 상품 목록을 불러온 뒤 수요 검증 대시보드(SCR-023)를 보인다', async () => {
    renderWithRoute('/biz/admin?tab=dashboard', TEST_AUTH_STATES.company);
    expect(screen.getByRole('main')).toHaveAttribute('data-screen-id', 'SCR-023');
    // LocationProbe의 <output>도 status라 글자로 찾는다.
    expect(screen.getByText('대시보드를 불러오는 중')).toBeInTheDocument();
    await screen.findByRole('group', { name: '가상 구매 전환율' });
    expect(tabs().getByRole('button', { name: '수요 검증 대시보드' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(
      screen.getByRole('heading', { name: MOCK_COMPANY_PRODUCTS[0].name }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('group', { name: '가상 구매 전환율' })).getByText('33.2%'),
    ).toBeInTheDocument();
  });

  it('탭을 누르면 해당 탭으로 바뀐다', () => {
    renderWithRoute('/biz/admin', TEST_AUTH_STATES.company);
    fireEvent.click(tabs().getByRole('button', { name: '수요 검증 대시보드' }));
    expect(screen.getByRole('main')).toHaveAttribute('data-screen-id', 'SCR-023');
    fireEvent.click(tabs().getByRole('button', { name: 'AI 인사이트' }));
    expect(screen.queryByRole('group', { name: '가상 구매 전환율' })).not.toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveAttribute('data-screen-id', 'SCR-023');
    expect(tabs().getByRole('button', { name: 'AI 인사이트' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('ROC-61: ?tab=insights면 판정 카드와 리포트 칸을 보이고, 리포트 만들기를 누르면 생성 중을 거쳐 리포트가 나온다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      renderWithRoute('/biz/admin?tab=insights', TEST_AUTH_STATES.company);
      expect(screen.getByText('AI 인사이트를 불러오는 중')).toBeInTheDocument();
      const panel = within(await screen.findByRole('region', { name: 'AI 인사이트 리포트' }));
      expect(screen.getByRole('list', { name: '서버 판정' })).toBeInTheDocument();
      expect(screen.queryByRole('group', { name: '추이 단위' })).not.toBeInTheDocument();

      fireEvent.click(panel.getByRole('button', { name: '리포트 만들기' }));
      expect(panel.getByRole('button', { name: '생성 중…' })).toBeDisabled();
      await act(() => vi.advanceTimersByTimeAsync(MOCK_INSIGHT_STEP_MS));
      expect(panel.getByText(/^실행 ID run-a7k3m9x2p4/)).toBeInTheDocument();
      await act(() => vi.advanceTimersByTimeAsync(MOCK_INSIGHT_STEP_MS * 2));
      expect(panel.getByText('한 줄 결론')).toBeInTheDocument();
      expect(panel.getByRole('button', { name: '다시 만들기' })).toBeInTheDocument();

      // 상품을 바꾸면 그 상품은 아직 요청 전이다
      fireEvent.change(screen.getByLabelText('상품'), {
        target: { value: MOCK_COMPANY_PRODUCTS[1].id },
      });
      expect(
        await within(await screen.findByRole('region', { name: 'AI 인사이트 리포트' })).findByRole(
          'button',
          { name: '리포트 만들기' },
        ),
      ).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('추이 단위·기간·상품을 바꾸면 지표를 다시 불러와 바뀌고, 그동안 조건 선택과 포커스는 그대로다', async () => {
    renderWithRoute('/biz/admin?tab=dashboard', TEST_AUTH_STATES.company);
    const conversion = async () =>
      within(await screen.findByRole('group', { name: '가상 구매 전환율' }));
    expect((await conversion()).getByText('−5.1%p')).toBeInTheDocument();

    const daily = screen.getByRole('button', { name: '일별' });
    daily.focus();
    fireEvent.click(daily);
    expect(screen.getByText('지표를 불러오는 중')).toBeInTheDocument();
    expect(daily).toHaveFocus();
    expect(daily).toHaveAttribute('aria-pressed', 'true');
    expect((await conversion()).getByText('+3.9%p')).toBeInTheDocument();
    expect(daily).toHaveFocus();

    const period = screen.getByLabelText('기간');
    period.focus();
    fireEvent.change(period, { target: { value: 'last-week' } });
    expect(period).toHaveFocus();
    expect(
      within(await screen.findByRole('group', { name: '조회한 사람 (표본 수)' })).getByText('71명'),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('상품'), {
      target: { value: MOCK_COMPANY_PRODUCTS[1].id },
    });
    expect(
      screen.getByRole('heading', { name: MOCK_COMPANY_PRODUCTS[1].name }),
    ).toBeInTheDocument();
    await conversion();
    expect(screen.queryByRole('group', { name: /가격 위치/ })).not.toBeInTheDocument();
  });

  it('ROC-55: 추이 단위·기간을 바꾸면 기간별 추이와 고객군이 다시 그려진다', async () => {
    renderWithRoute('/biz/admin?tab=dashboard', TEST_AUTH_STATES.company);
    const chart = async () => within(await screen.findByRole('group', { name: '기간별 추이' }));
    expect((await chart()).getAllByText('1주차').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: '일별' }));
    expect((await chart()).getAllByText('10/5').length).toBeGreaterThan(0);
    expect(screen.getByText('일 단위 · Asia/Seoul 기준')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('기간'), { target: { value: 'last-week' } });
    await screen.findByText('지표를 불러오는 중');
    expect((await chart()).queryAllByText('10/5')).toHaveLength(0);
    expect((await chart()).getAllByText('10/19').length).toBeGreaterThan(0);
    const forest = within(screen.getByRole('group', { name: '고객군별 반응 · 연령대 · 성별' }));
    expect(forest.getByText('48.1% · 27명')).toBeInTheDocument();
  });

  it('기간 선택지는 고른 상품의 운영 기간 안이고, 상품을 바꾸면 그 상품의 운영 기간 전체로 돌아간다', async () => {
    renderWithRoute('/biz/admin?tab=dashboard', TEST_AUTH_STATES.company);
    await screen.findByRole('group', { name: '가상 구매 전환율' });
    const period = () => screen.getByLabelText<HTMLSelectElement>('기간');
    fireEvent.change(period(), { target: { value: 'last-week' } });
    expect(period().value).toBe('last-week');

    fireEvent.change(screen.getByLabelText('상품'), {
      target: { value: MOCK_COMPANY_PRODUCTS[1].id },
    });
    expect(period().value).toBe('all');
    expect(
      within(period())
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['2026-10-12 ~ 2026-10-25', '2026-10-19 ~ 2026-10-25']);
  });
});
