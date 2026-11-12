import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import { OrderCompleteModal, type OrderCompleteModalProps } from './OrderCompleteModal';

function renderComplete(props: Partial<OrderCompleteModalProps> = {}) {
  return renderInRouter(
    <OrderCompleteModal
      open
      order={{ orderNo: '2610281422', payLabel: '새벽카드', totalAmount: 8600 }}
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

  // TC 시나리오 없음: ROC-315 — 주문 완료 모달에는 가격 평가 영역이 없다(가격 평가는 마이페이지 주문 카드 하단에서만 받는다).
  it('ROC-315: 가격 평가를 묻지 않는다(영역·안내 문구 없음)', () => {
    renderComplete();

    const dialog = screen.getByRole('dialog', { name: '가상 주문이 완료됐어요' });
    expect(within(dialog).queryByText(/가격 평가/)).not.toBeInTheDocument();
    expect(within(dialog).queryByText(/이 가격, 어떠세요/)).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('group')).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: /비싸다|적절하다|싸다/ })).toBeNull();
  });

  it('쇼핑 계속하기는 onClose를 부르고, 주문 내역 보기는 주문 내역으로 간다', () => {
    const handleClose = vi.fn();
    renderComplete({ onClose: handleClose, orderHistoryPath: '/my' });

    fireEvent.click(screen.getByRole('button', { name: '쇼핑 계속하기' }));
    expect(handleClose).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', { name: /주문 내역/ })).toHaveAttribute('href', '/my');
  });
});
