import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import type { PriceRatingItem } from './checkoutTypes';
import { OrderCompleteModal, type OrderCompleteModalProps } from './OrderCompleteModal';

/** Figma SCR-010(100:1165) 예시. 가격 평가는 테스트 상품만 묻는다(감자칩 제외). */
const RATING_ITEMS: readonly PriceRatingItem[] = [
  { productId: 'p-cola', productName: '콜라향 제로 탄산수', price: 1500 },
  { productId: 'p-gimbap', productName: '떡갈비 냉동 김밥', price: 3900 },
];

function renderComplete(props: Partial<OrderCompleteModalProps> = {}) {
  return renderInRouter(
    <OrderCompleteModal
      open
      order={{ orderNo: '2610281422', payLabel: '새벽카드', totalAmount: 8600 }}
      priceRatingItems={RATING_ITEMS}
      onClose={() => {}}
      {...props}
    />,
  );
}

describe('OrderCompleteModal(SCR-010) — ROC-33', () => {
  it('주문번호·결제 수단·결제 금액과 실제로 나간 돈 0원을 보여 준다', () => {
    renderComplete();

    const dialog = screen.getByRole('dialog', { name: '가상 주문이 완료됐어요' });
    expect(dialog).toHaveAccessibleDescription('실제로 결제되거나 배송되지 않아요.');
    expect(within(dialog).getByText('주문번호').nextElementSibling).toHaveTextContent('2610281422');
    expect(within(dialog).getByText('결제 수단').nextElementSibling).toHaveTextContent(
      '새벽카드 (가상)',
    );
    expect(within(dialog).getByText('결제 금액 (가상)').nextElementSibling).toHaveTextContent(
      '8,600원',
    );
    expect(within(dialog).getByText('실제로 나간 돈').nextElementSibling).toHaveTextContent('0원');
  });

  it('모바일 시트(1280px 미만)에서도 결제 수단 줄을 보여 준다(D23 완료에 카드 이름 표시)', () => {
    // jsdom은 Tailwind CSS를 읽지 않으므로, 반응형 접두사가 없는 기본(모바일) 숨김 규칙만 넣어 확인한다.
    const style = document.createElement('style');
    style.textContent = '.hidden { display: none; }';
    document.head.append(style);
    try {
      renderComplete();

      const payRow = screen.getByText('결제 수단').closest('div');
      expect(payRow).toBeVisible();
      expect(payRow).toHaveTextContent('새벽카드 (가상)');
    } finally {
      style.remove();
    }
  });

  it('결제 수단 이름이 없으면 결제 수단 줄을 두지 않는다', () => {
    renderComplete({ order: { orderNo: '2610281422', payLabel: null, totalAmount: 8600 } });

    expect(screen.queryByText('결제 수단')).not.toBeInTheDocument();
  });

  it('가격 평가를 상품마다 묻고, 고르면 응답 완료를 보여 주고 다른 답으로 바꿀 수 있다', () => {
    const handleRatingChange = vi.fn();
    renderComplete({ onPriceRatingChange: handleRatingChange });

    const cola = screen.getByRole('group', { name: /콜라향 제로 탄산수 · 1,500원/ });
    const gimbap = screen.getByRole('group', { name: /떡갈비 냉동 김밥 · 3,900원/ });
    expect(within(cola).getByText(/응답하지 않아도 주문은 완료돼요/)).toBeInTheDocument();

    fireEvent.click(within(cola).getByRole('button', { name: '적절하다' }));
    expect(handleRatingChange).toHaveBeenLastCalledWith('p-cola', 'fair');
    expect(within(cola).getByRole('button', { name: '적절하다' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const answered = within(cola).getByText('응답했어요. 다른 답으로 바꿀 수 있어요.');
    expect(answered.querySelector('[data-icon="check"]')).not.toBeNull();
    // 다른 상품은 그대로 미응답이다.
    expect(within(gimbap).getByText(/응답하지 않아도 주문은 완료돼요/)).toBeInTheDocument();

    fireEvent.click(within(cola).getByRole('button', { name: '싸다' }));
    expect(handleRatingChange).toHaveBeenLastCalledWith('p-cola', 'cheap');
    expect(within(cola).getByRole('button', { name: '싸다' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(cola).getByRole('button', { name: '적절하다' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('처음 응답 값을 받으면 응답 완료로 시작한다', () => {
    renderComplete({ initialPriceRatings: { 'p-cola': 'expensive' } });

    const cola = screen.getByRole('group', { name: /콜라향 제로 탄산수/ });
    expect(within(cola).getByRole('button', { name: '비싸다' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('물어볼 상품이 없으면 가격 평가 영역을 두지 않는다', () => {
    renderComplete({ priceRatingItems: [] });

    expect(screen.queryByText(/이 가격, 어떠세요/)).not.toBeInTheDocument();
    expect(screen.queryByText(/가격 평가/)).not.toBeInTheDocument();
  });

  it('쇼핑 계속하기는 onClose를 부르고, 주문 내역 보기는 주문 내역으로 간다', () => {
    const handleClose = vi.fn();
    renderComplete({ onClose: handleClose, orderHistoryPath: '/my' });

    fireEvent.click(screen.getByRole('button', { name: '쇼핑 계속하기' }));
    expect(handleClose).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', { name: /주문 내역/ })).toHaveAttribute('href', '/my');
  });
});
