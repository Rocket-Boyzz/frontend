import { fireEvent, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import { CartModal, type CartModalProps } from './CartModal';
import type { CartItem } from './cartTypes';

/** Figma SCR-008(100:320) 예시 장바구니: 3종 4개, 8,600원. */
const ITEMS: readonly CartItem[] = [
  {
    productId: 'p-cola',
    productName: '콜라향 제로 탄산수',
    price: 1500,
    quantity: 2,
    imageUrl: '',
  },
  { productId: 'p-chips', productName: '버터꿀 감자칩', price: 1700, quantity: 1, imageUrl: '' },
  {
    productId: 'p-gimbap',
    productName: '떡갈비 냉동 김밥',
    price: 3900,
    quantity: 1,
    imageUrl: '',
  },
];

function renderCart(props: Partial<CartModalProps> = {}) {
  return renderInRouter(<CartModal open items={ITEMS} onClose={() => {}} {...props} />);
}

function getRow(productName: string) {
  const row = screen.getByText(productName).closest('li');
  if (!row) throw new Error(`${productName} 행이 없다`);
  return row;
}

/** 부모처럼 onRemove를 받으면 items에서 그 상품을 지우고 다시 그린다. */
function RemovableCart({ initialItems }: { initialItems: readonly CartItem[] }) {
  const [items, setItems] = useState(initialItems);
  return (
    <CartModal
      open
      items={items}
      onClose={() => {}}
      onRemove={(productId) =>
        setItems((current) => current.filter((item) => item.productId !== productId))
      }
    />
  );
}

/** 모두 수량 1이라 줄이기 버튼이 곧 빼기 버튼이다. */
const SINGLE_QUANTITY_ITEMS: readonly CartItem[] = ITEMS.map((item) => ({ ...item, quantity: 1 }));

describe('CartModal(SCR-008) — ROC-37', () => {
  it('ROC-37 담은 상품의 이름·단가·수량·금액을 목록으로 보여 준다', () => {
    renderCart();

    const dialog = screen.getByRole('dialog', { name: '장바구니' });
    expect(within(dialog).getAllByRole('listitem')).toHaveLength(3);
    const cola = getRow('콜라향 제로 탄산수');
    expect(within(cola).getByText('1,500원')).toBeInTheDocument();
    expect(within(cola).getByText('3,000원')).toBeInTheDocument();
    expect(within(cola).getByRole('group', { name: '콜라향 제로 탄산수 수량' })).toHaveTextContent(
      '2',
    );
  });

  it('ROC-37 수량을 늘리거나 줄이면 상품 id와 새 수량을 넘긴다', () => {
    const handleChangeQuantity = vi.fn();
    renderCart({ onChangeQuantity: handleChangeQuantity });

    fireEvent.click(screen.getByRole('button', { name: '콜라향 제로 탄산수 수량 늘리기' }));
    expect(handleChangeQuantity).toHaveBeenLastCalledWith('p-cola', 3);
    fireEvent.click(screen.getByRole('button', { name: '콜라향 제로 탄산수 수량 줄이기' }));
    expect(handleChangeQuantity).toHaveBeenLastCalledWith('p-cola', 1);
  });

  it('ROC-37 수량 상한(99)에서는 늘리기 버튼이 비활성이고, 9에서는 더 늘릴 수 있다', () => {
    const { unmount } = renderCart({ items: [{ ...ITEMS[0], quantity: 9 }] });
    expect(
      screen.getByRole('button', { name: '콜라향 제로 탄산수 수량 늘리기' }),
    ).not.toHaveAttribute('aria-disabled', 'true');
    unmount();

    renderCart({ items: [{ ...ITEMS[0], quantity: 99 }] });
    // 상한에서도 포커스를 잃지 않게 disabled 대신 aria-disabled로 막는다(ROC-273).
    expect(screen.getByRole('button', { name: '콜라향 제로 탄산수 수량 늘리기' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('ROC-37 수량이 1인 상품을 줄이면 상품 이름이 든 빼기 버튼으로 삭제를 넘긴다', () => {
    const handleRemove = vi.fn();
    const handleChangeQuantity = vi.fn();
    renderCart({ onRemove: handleRemove, onChangeQuantity: handleChangeQuantity });

    fireEvent.click(screen.getByRole('button', { name: '버터꿀 감자칩 장바구니에서 빼기' }));

    expect(handleRemove).toHaveBeenCalledWith('p-chips');
    expect(handleChangeQuantity).not.toHaveBeenCalled();
  });

  it('ROC-37 합계를 금액 요약(Receipt)과 결제 버튼에 보여 준다', () => {
    renderCart();

    expect(screen.getByText('상품 금액').nextElementSibling).toHaveTextContent('8,600원');
    expect(screen.getByText('결제 금액 (가상)').nextElementSibling).toHaveTextContent('8,600원');
    expect(screen.getByText('실제로 나가는 돈').nextElementSibling).toHaveTextContent('0원');
  });

  it('ROC-37 가상 결제 버튼은 담은 상품 전체를 넘긴다', () => {
    const handleCheckout = vi.fn();
    renderCart({ onCheckout: handleCheckout });

    fireEvent.click(screen.getByRole('button', { name: '8,600원 가상 결제하기' }));

    expect(handleCheckout).toHaveBeenCalledWith(ITEMS);
  });

  it('ROC-37 빈 장바구니면 안내와 장보기 링크를 보여 주고 결제 버튼과 금액 요약을 두지 않는다', () => {
    const handleClose = vi.fn();
    renderCart({ items: [], onClose: handleClose });

    const dialog = screen.getByRole('dialog', { name: '장바구니' });
    expect(within(dialog).getByText('장바구니가 비어 있습니다.')).toBeInTheDocument();
    expect(within(dialog).getByText('마음에 드는 상품을 담아 보세요.')).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: /가상 결제하기/ })).not.toBeInTheDocument();
    expect(within(dialog).queryByText('상품 금액')).not.toBeInTheDocument();

    const link = within(dialog).getByRole('link', { name: '장보기로 가기' });
    expect(link).toHaveAttribute('href', '/shop');
    fireEvent.click(link);
    expect(handleClose).toHaveBeenCalled();
  });

  it('ROC-37 닫기 버튼과 Esc로 닫는다', () => {
    const handleClose = vi.fn();
    renderCart({ onClose: handleClose });

    fireEvent.click(screen.getByRole('button', { name: '닫기' }));
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

    expect(handleClose).toHaveBeenCalledTimes(2);
  });

  it('ROC-37 open이 false면 그리지 않는다', () => {
    renderCart({ open: false });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  describe('ROC-264 상품별 삭제 버튼', () => {
    it('ROC-264 상품마다 상품 이름이 든 삭제 버튼이 있고, 수량 줄이기·빼기 버튼과 이름이 겹치지 않는다', () => {
      renderCart();

      for (const item of ITEMS) {
        const deleteButton = within(getRow(item.productName)).getByRole('button', {
          name: `${item.productName} 장바구니에서 삭제`,
        });
        expect(deleteButton).toBeEnabled();
        expect(deleteButton.closest('[role="group"]')).toBeNull();
      }
      expect(screen.getAllByRole('button', { name: /장바구니에서 삭제$/ })).toHaveLength(3);
      expect(screen.getAllByRole('button', { name: /장바구니에서 빼기$/ })).toHaveLength(2);
    });

    it('ROC-264 수량이 2 이상이어도 삭제 버튼 한 번으로 그 상품을 통째로 빼 달라고 넘긴다', () => {
      const handleRemove = vi.fn();
      const handleChangeQuantity = vi.fn();
      renderCart({ onRemove: handleRemove, onChangeQuantity: handleChangeQuantity });

      fireEvent.click(screen.getByRole('button', { name: '콜라향 제로 탄산수 장바구니에서 삭제' }));

      expect(handleRemove).toHaveBeenCalledTimes(1);
      expect(handleRemove).toHaveBeenCalledWith('p-cola');
      expect(handleChangeQuantity).not.toHaveBeenCalled();
    });

    it('ROC-264 삭제하면 그 상품이 사라지고 합계가 바로 줄어든다', () => {
      renderInRouter(<RemovableCart initialItems={ITEMS} />);

      fireEvent.click(screen.getByRole('button', { name: '콜라향 제로 탄산수 장바구니에서 삭제' }));

      expect(screen.queryByText('콜라향 제로 탄산수')).not.toBeInTheDocument();
      expect(screen.getAllByRole('listitem')).toHaveLength(2);
      expect(screen.getByText('상품 금액').nextElementSibling).toHaveTextContent('5,600원');
      expect(screen.getByRole('button', { name: '5,600원 가상 결제하기' })).toBeInTheDocument();
    });

    it('ROC-264 가운데 상품을 삭제하면 포커스가 모달 안의 다음 상품 삭제 버튼으로 옮겨진다', () => {
      renderInRouter(<RemovableCart initialItems={ITEMS} />);

      const deleteButton = screen.getByRole('button', { name: '버터꿀 감자칩 장바구니에서 삭제' });
      deleteButton.focus();
      fireEvent.click(deleteButton);

      expect(screen.getByRole('dialog', { name: '장바구니' })).toContainElement(
        document.activeElement as HTMLElement,
      );
      expect(
        screen.getByRole('button', { name: '떡갈비 냉동 김밥 장바구니에서 삭제' }),
      ).toHaveFocus();
    });

    it('ROC-264 첫 상품을 삭제하면 같은 자리에 온 다음 상품의 삭제 버튼으로 포커스를 옮기고, 이어서 지울 수 있다', () => {
      renderInRouter(<RemovableCart initialItems={ITEMS} />);

      const deleteButton = screen.getByRole('button', {
        name: '콜라향 제로 탄산수 장바구니에서 삭제',
      });
      deleteButton.focus();
      fireEvent.click(deleteButton);

      const nextDeleteButton = screen.getByRole('button', {
        name: '버터꿀 감자칩 장바구니에서 삭제',
      });
      expect(nextDeleteButton).toHaveFocus();
      fireEvent.click(nextDeleteButton);
      expect(
        screen.getByRole('button', { name: '떡갈비 냉동 김밥 장바구니에서 삭제' }),
      ).toHaveFocus();
    });

    it('ROC-264 마지막 상품을 삭제하면 이전 상품의 삭제 버튼으로 포커스를 옮긴다', () => {
      renderInRouter(<RemovableCart initialItems={ITEMS} />);

      const deleteButton = screen.getByRole('button', {
        name: '떡갈비 냉동 김밥 장바구니에서 삭제',
      });
      deleteButton.focus();
      fireEvent.click(deleteButton);

      expect(screen.getByRole('button', { name: '버터꿀 감자칩 장바구니에서 삭제' })).toHaveFocus();
    });

    it('ROC-264 수량 2인 마지막 상품을 삭제하면 빈 장바구니가 되고 장보기로 가기 링크로 포커스를 옮긴다', () => {
      renderInRouter(<RemovableCart initialItems={[ITEMS[0]]} />);

      const deleteButton = screen.getByRole('button', {
        name: '콜라향 제로 탄산수 장바구니에서 삭제',
      });
      deleteButton.focus();
      fireEvent.click(deleteButton);

      expect(screen.getByText('장바구니가 비어 있습니다.')).toBeInTheDocument();
      expect(screen.queryByText('상품 금액')).not.toBeInTheDocument();
      expect(screen.getByRole('link', { name: '장보기로 가기' })).toHaveFocus();
    });
  });

  describe('ROC-37 상품을 뺀 뒤 포커스(NFR-012)', () => {
    it('ROC-37 가운데 상품을 빼면 같은 자리에 온 다음 상품의 첫 수량 버튼으로 포커스를 옮긴다', () => {
      renderInRouter(<RemovableCart initialItems={SINGLE_QUANTITY_ITEMS} />);

      const removeButton = screen.getByRole('button', { name: '버터꿀 감자칩 장바구니에서 빼기' });
      removeButton.focus();
      fireEvent.click(removeButton);

      expect(screen.queryByText('버터꿀 감자칩')).not.toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: '떡갈비 냉동 김밥 장바구니에서 빼기' }),
      ).toHaveFocus();
    });

    it('ROC-37 마지막 상품을 빼면 이전 상품의 첫 수량 버튼으로 포커스를 옮긴다', () => {
      renderInRouter(<RemovableCart initialItems={SINGLE_QUANTITY_ITEMS} />);

      const removeButton = screen.getByRole('button', {
        name: '떡갈비 냉동 김밥 장바구니에서 빼기',
      });
      removeButton.focus();
      fireEvent.click(removeButton);

      expect(screen.getByRole('button', { name: '버터꿀 감자칩 장바구니에서 빼기' })).toHaveFocus();
    });

    it('ROC-37 하나뿐인 상품을 빼면 빈 장바구니의 장보기로 가기 링크로 포커스를 옮긴다', () => {
      renderInRouter(<RemovableCart initialItems={[SINGLE_QUANTITY_ITEMS[0]]} />);

      const removeButton = screen.getByRole('button', {
        name: '콜라향 제로 탄산수 장바구니에서 빼기',
      });
      removeButton.focus();
      fireEvent.click(removeButton);

      expect(screen.getByText('장바구니가 비어 있습니다.')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: '장보기로 가기' })).toHaveFocus();
    });
  });
});
