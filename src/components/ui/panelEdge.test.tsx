import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SHOP_CATEGORY_MOCKS } from '../../pages/shop/categoryMocks';
import { renderInRouter } from '../../test/renderInRouter';
import { CartModal } from '../cart/CartModal';
import { CheckoutModal } from '../checkout/CheckoutModal';
import { OrderCompleteModal } from '../checkout/OrderCompleteModal';
import { CategorySheet } from '../consumer/CategorySheet';
import { PANEL_EDGE_CLASS } from './classNames';
import { Modal } from './Modal';
import { Toast } from './Toast';

const EDGE_CLASSES = PANEL_EDGE_CLASS.split(' ');

/** 클래스가 있는 가장 가까운 안쪽 요소(스크롤 영역 등)를 찾는다. */
function elementsWithClass(root: Element, className: string): Element[] {
  return Array.from(root.querySelectorAll('*')).filter((element) =>
    element.classList.contains(className),
  );
}

// TC 시나리오 없음: ROC-277 — 그림자로만 경계가 보이는 패널에 고대비용 투명 외곽선을, 스크롤 영역에 overscroll-contain을 건다. 모양은 브라우저에서 확인한다.
describe('패널 고대비 경계와 스크롤 가두기 (ROC-277)', () => {
  it('ROC-277: 확인 모달 패널은 투명 외곽선을 갖고 스크롤이 뒤 화면으로 번지지 않는다', () => {
    render(<Modal open onClose={vi.fn()} title="제목" />);

    const panel = screen.getByRole('heading', { name: '제목' }).parentElement?.parentElement;
    expect(panel).toHaveClass(...EDGE_CLASSES, 'overflow-y-auto', 'overscroll-contain');
  });

  it('ROC-277: 토스트 상자는 투명 외곽선을 갖는다', () => {
    render(<Toast open message="저장했어요" onClose={vi.fn()} />);

    expect(screen.getByText('저장했어요').parentElement).toHaveClass(...EDGE_CLASSES);
  });

  it('ROC-277: 장바구니 모달의 패널과 본문 스크롤 영역에 걸린다', () => {
    renderInRouter(<CartModal open items={[]} onClose={vi.fn()} />);

    const dialog = screen.getByRole('dialog');
    expect(dialog.querySelector('[data-screen-id="SCR-008"]')).toHaveClass(
      ...EDGE_CLASSES,
      'xl:overscroll-contain',
    );
    expect(elementsWithClass(dialog, 'overscroll-contain')).toHaveLength(1);
  });

  it('ROC-277: 결제 모달의 패널·본문 스크롤 영역과 처리 중 상자에 걸린다', () => {
    const { rerender } = render(<CheckoutModal open items={[]} onClose={vi.fn()} />);

    let dialog = screen.getByRole('dialog');
    expect(dialog.querySelector('[data-screen-id="SCR-009"]')).toHaveClass(
      ...EDGE_CLASSES,
      'xl:overscroll-contain',
    );
    expect(elementsWithClass(dialog, 'overscroll-contain')).toHaveLength(1);

    rerender(<CheckoutModal open items={[]} onClose={vi.fn()} isSubmitting />);
    dialog = screen.getByRole('dialog');
    expect(dialog.querySelector('[data-screen-id="SCR-009"]')).toHaveClass(...EDGE_CLASSES);
  });

  it('ROC-277: 주문 완료 모달의 패널과 본문 스크롤 영역에 걸린다', () => {
    renderInRouter(
      <OrderCompleteModal open order={{ orderNo: 'A-1', totalAmount: 0 }} onClose={vi.fn()} />,
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog.querySelector('[data-screen-id="SCR-010"]')).toHaveClass(
      ...EDGE_CLASSES,
      'xl:overscroll-contain',
    );
    expect(elementsWithClass(dialog, 'overscroll-contain')).toHaveLength(1);
  });

  it('ROC-277: 카테고리 시트의 중분류·소분류 두 열이 각자 스크롤을 가둔다', () => {
    renderInRouter(<CategorySheet categories={SHOP_CATEGORY_MOCKS.items} onClose={vi.fn()} />);

    expect(elementsWithClass(screen.getByRole('dialog'), 'overscroll-contain')).toHaveLength(2);
  });
});
