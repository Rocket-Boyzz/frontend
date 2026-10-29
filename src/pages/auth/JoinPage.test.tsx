import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import { JoinPage } from './JoinPage';

const SUBMIT = '가입 완료';

function radioLabels(container: HTMLElement) {
  return within(container)
    .getAllByRole('radio')
    .map((radio) => radio.closest('label')?.textContent);
}

describe('JoinPage (ROC-28 SCR-004 추가 정보 입력 v2)', () => {
  it('ROC-28 — 연령대 5구간과 성별 2개만 고르고 다른 입력은 없다(NFR-007·ADR-018)', () => {
    renderInRouter(<JoinPage nickname="장보는곰" />);

    expect(
      screen.getByRole('heading', { level: 1, name: '장보는곰 님, 연령대와 성별을 알려 주세요' }),
    ).toBeInTheDocument();
    expect(radioLabels(screen.getByRole('group', { name: '연령대' }))).toEqual([
      '10대',
      '20대',
      '30대',
      '40대',
      '50대+',
    ]);
    expect(radioLabels(screen.getByRole('group', { name: '성별' }))).toEqual(['여성', '남성']);
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('ROC-28 — 둘 다 고르기 전에는 가입 완료가 비활성이고 항목별 안내와 수집 목적을 보인다(FR-001, 181:1871)', () => {
    renderInRouter(<JoinPage />);

    expect(screen.getByRole('button', { name: SUBMIT })).toBeDisabled();
    expect(screen.getByRole('group', { name: '연령대' })).toHaveAccessibleDescription(
      '연령대를 골라 주세요.',
    );
    expect(screen.getByRole('group', { name: '성별' })).toHaveAccessibleDescription(
      '성별을 골라 주세요.',
    );
    expect(
      screen.getByText(/기업이 상품 반응을 연령대·성별로 나눠 보는 데만 쓰여요/),
    ).toBeInTheDocument();
  });

  it('ROC-28 — 하나만 고르면 고른 항목의 안내는 사라지고 버튼은 그대로 비활성이다', () => {
    renderInRouter(<JoinPage />);

    fireEvent.click(screen.getByRole('radio', { name: '20대' }));

    expect(screen.queryByText('연령대를 골라 주세요.')).not.toBeInTheDocument();
    expect(screen.getByText('성별을 골라 주세요.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: SUBMIT })).toBeDisabled();
  });

  it('ROC-28 — 둘 다 고르면 가입 완료로 보낼 값(연령대·여/남)을 넘긴다', () => {
    const handleSubmit = vi.fn();
    renderInRouter(<JoinPage onSubmit={handleSubmit} />);

    fireEvent.click(screen.getByRole('radio', { name: '50대+' }));
    fireEvent.click(screen.getByRole('radio', { name: '여성' }));
    fireEvent.click(screen.getByRole('button', { name: SUBMIT }));

    expect(handleSubmit).toHaveBeenCalledWith({ ageGroup: '50대+', gender: '여' });
  });

  it('ROC-28 — 제공자에게서 받은 값은 미리 골라 두고, 바꿀 수 있다', () => {
    const handleSubmit = vi.fn();
    renderInRouter(<JoinPage initialAgeGroup="30대" initialGender="남" onSubmit={handleSubmit} />);

    expect(screen.getByRole('radio', { name: '30대' })).toBeChecked();
    expect(screen.getByRole('radio', { name: '남성' })).toBeChecked();
    fireEvent.click(screen.getByRole('radio', { name: '40대' }));
    fireEvent.click(screen.getByRole('button', { name: SUBMIT }));

    expect(handleSubmit).toHaveBeenCalledWith({ ageGroup: '40대', gender: '남' });
  });

  it('ROC-28 — 처리 중이면 버튼과 타일을 막고 aria-busy를 둔다', () => {
    renderInRouter(<JoinPage initialAgeGroup="20대" initialGender="여" isSubmitting />);

    const button = screen.getByRole('button', { name: SUBMIT });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    for (const radio of screen.getAllByRole('radio')) expect(radio).toBeDisabled();
  });

  it('ROC-28 — 저장 실패는 오류 Notice로 서버 message와 요청 ID를 보인다(Figma에 없음)', () => {
    renderInRouter(
      <JoinPage error={{ message: '연령대와 성별을 모두 골라 주세요.', requestId: 'req_1' }} />,
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('연령대와 성별을 모두 골라 주세요.');
    expect(alert).toHaveTextContent('req_1');
  });

  it('ROC-28 — 서버 message가 없으면 기본 문구를 보인다', () => {
    renderInRouter(<JoinPage error={{}} />);

    expect(screen.getByRole('alert')).toHaveTextContent('저장하지 못했어요');
  });

  it('ROC-28 — 하단 고정 버튼 영역은 폼 간격 18에 맞춰 위 여백을 줄인다(182:1794: 본문 아래 16 + 버튼 영역 위 12)', () => {
    renderInRouter(<JoinPage />);

    expect(screen.getByRole('button', { name: SUBMIT }).parentElement).toHaveClass('max-lg:pt-2.5');
  });

  describe('처음으로(데스크톱 오른쪽 위 링크·모바일 ←)', () => {
    it('ROC-28 — 기본은 지금처럼 처음으로(/) 간다', () => {
      renderInRouter(<JoinPage />);

      expect(screen.getByRole('link', { name: '← 처음으로' })).toHaveAttribute('href', '/');
      expect(screen.getByRole('link', { name: '처음으로' })).toHaveAttribute('href', '/');
    });

    it('ROC-28 — back으로 데스크톱 링크와 모바일 ←의 이동 대상을 함께 바꾼다', () => {
      renderInRouter(<JoinPage back={{ label: '계정 다시 고르기', to: '/login' }} />);

      expect(screen.getByRole('link', { name: '← 계정 다시 고르기' })).toHaveAttribute(
        'href',
        '/login',
      );
      expect(screen.getByRole('link', { name: '계정 다시 고르기' })).toHaveAttribute(
        'href',
        '/login',
      );
      expect(screen.queryByRole('link', { name: /처음으로/ })).not.toBeInTheDocument();
    });

    it('ROC-28 — back에 동작(onClick)을 넘기면 두 곳 모두 버튼이 되어 그 동작을 부른다', () => {
      const handleBack = vi.fn();
      renderInRouter(<JoinPage back={{ label: '로그아웃하고 처음으로', onClick: handleBack }} />);

      fireEvent.click(screen.getByRole('button', { name: '← 로그아웃하고 처음으로' }));
      fireEvent.click(screen.getByRole('button', { name: '로그아웃하고 처음으로' }));

      expect(handleBack).toHaveBeenCalledTimes(2);
    });

    it('ROC-28 — 환영 화면의 데스크톱 링크도 같은 back을 쓴다', () => {
      renderInRouter(
        <JoinPage step="welcome" back={{ label: '계정 다시 고르기', to: '/login' }} />,
      );

      expect(screen.getByRole('link', { name: '← 계정 다시 고르기' })).toHaveAttribute(
        'href',
        '/login',
      );
    });
  });

  describe('가입 완료 환영(181:1935)', () => {
    it('ROC-28 — 고른 연령대로 첫 안내를 쓰고, 장보기 시작하기는 홈으로 간다', () => {
      const handleStart = vi.fn();
      renderInRouter(
        <JoinPage
          step="welcome"
          nickname="장보는곰"
          initialAgeGroup="20대"
          onStartShopping={handleStart}
        />,
      );

      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
        '가입이 끝났어요, 장보는곰 님',
      );
      expect(screen.getByText('홈에서 20대가 좋아할 신상품부터 보여 드려요.')).toBeInTheDocument();
      const start = screen.getByRole('link', { name: '장보기 시작하기' });
      expect(start).toHaveAttribute('href', '/home');
      fireEvent.click(start);
      expect(handleStart).toHaveBeenCalled();
      expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    });
  });
});
