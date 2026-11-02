import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MOCK_COMPANY_PRODUCTS } from '../dashboard/dashboardMocks';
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

  it('?tab=dashboard면 수요 검증 대시보드(SCR-023)를 보인다', () => {
    renderWithRoute('/biz/admin?tab=dashboard', TEST_AUTH_STATES.company);
    expect(screen.getByRole('main')).toHaveAttribute('data-screen-id', 'SCR-023');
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
    expect(screen.getByText('AI 인사이트는 준비 중이에요.')).toBeInTheDocument();
  });

  it('추이 단위·기간·상품을 바꾸면 지표가 바뀐다', () => {
    renderWithRoute('/biz/admin?tab=dashboard', TEST_AUTH_STATES.company);
    const conversion = () => within(screen.getByRole('group', { name: '가상 구매 전환율' }));
    expect(conversion().getByText('−5.1%p')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '일별' }));
    expect(conversion().getByText('+3.9%p')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('기간'), { target: { value: 'last-week' } });
    expect(
      within(screen.getByRole('group', { name: '조회한 사람 (표본 수)' })).getByText('71명'),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('상품'), {
      target: { value: MOCK_COMPANY_PRODUCTS[1].id },
    });
    expect(
      screen.getByRole('heading', { name: MOCK_COMPANY_PRODUCTS[1].name }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: /가격 위치/ })).not.toBeInTheDocument();
  });
});
