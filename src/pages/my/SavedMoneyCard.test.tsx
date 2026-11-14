import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SavedMoneyCard } from './SavedMoneyCard';

function card() {
  return screen.getByRole('region', { name: '지킨 돈' });
}

describe('SavedMoneyCard(ROC-339, SCR-011 지킨 돈 카드, Figma 933:8254·933:8467)', () => {
  it('ROC-339: 라벨·금액·보조 줄(가상 주문 건수, 실제로 나간 돈 0원)을 보여 주고 금액이 있으면 초록이다', () => {
    render(<SavedMoneyCard summary={{ totalAmount: 16900, orderCount: 2 }} />);

    expect(within(card()).getByText('지킨 돈 (가상 결제 누적)')).toBeInTheDocument();
    const amount = within(card()).getByText('16,900원');
    expect(amount).toHaveClass('text-ok');
    expect(amount).not.toHaveClass('text-fg');
    expect(
      within(card()).getByText('가상 주문 2건 · 실제로 나간 돈은 0원이에요.'),
    ).toBeInTheDocument();
  });

  it('ROC-339: 주문이 없으면 0원을 기본 글자색으로 보여 준다(초록이 아니다)', () => {
    render(<SavedMoneyCard summary={{ totalAmount: 0, orderCount: 0 }} />);

    const amount = within(card()).getByText('0원');
    expect(amount).toHaveClass('text-fg');
    expect(amount).not.toHaveClass('text-ok');
    expect(
      within(card()).getByText('가상 주문 0건 · 실제로 나간 돈은 0원이에요.'),
    ).toBeInTheDocument();
  });

  it('ROC-339: 상품 수는 보여 주지 않는다', () => {
    render(<SavedMoneyCard summary={{ totalAmount: 16900, orderCount: 2 }} />);

    expect(card()).not.toHaveTextContent(/상품 \d/);
    expect(card()).not.toHaveTextContent(/\d+개/);
  });

  it('ROC-339: 보조 줄은 13px(text-body-sm)·text-sub, 안쪽 여백은 20(p-5)이라 프로필 카드와 맞는다', () => {
    render(<SavedMoneyCard summary={{ totalAmount: 16900, orderCount: 2 }} />);

    expect(card()).toHaveClass('p-5');
    expect(within(card()).getByText('가상 주문 2건 · 실제로 나간 돈은 0원이에요.')).toHaveClass(
      'text-body-sm',
      'text-sub',
    );
  });

  it('ROC-339: 불러오는 동안 금액 자리에 자리표시를 두고 알림 문구를 남기며 금액·건수는 보이지 않는다', () => {
    render(<SavedMoneyCard isLoading />);

    expect(card()).toHaveAttribute('aria-busy', 'true');
    expect(within(card()).getByRole('status')).toHaveTextContent('지킨 돈을 불러오는 중');
    expect(within(card()).getByText('지킨 돈 (가상 결제 누적)')).toBeInTheDocument();
    expect(card()).not.toHaveTextContent('원');
    expect(card()).not.toHaveTextContent('건');
  });

  it('ROC-339: 오류면 카드 안에만 안내를 보이고 금액은 보이지 않는다', () => {
    render(<SavedMoneyCard error={{ message: '' }} />);

    expect(within(card()).getByRole('alert')).toHaveTextContent('지킨 돈을 불러오지 못했어요');
    expect(card()).not.toHaveTextContent('0원이에요');
  });

  it('ROC-339: 오류에 서버 message가 있으면 그 문구를 보인다', () => {
    render(<SavedMoneyCard error={{ message: '소비자만 쓸 수 있어요.' }} />);

    expect(within(card()).getByRole('alert')).toHaveTextContent('소비자만 쓸 수 있어요.');
  });

  it('ROC-339: 오류 안내의 "다시 시도"가 onRetry를 부른다', () => {
    const onRetry = vi.fn();
    render(<SavedMoneyCard error={{ message: '' }} onRetry={onRetry} />);

    fireEvent.click(within(card()).getByRole('button', { name: '다시 시도' }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
