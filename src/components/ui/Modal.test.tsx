import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmModal, Modal, ModalFrame } from './Modal';

function ModalHarness({ onClose }: { onClose?: () => void }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setIsOpen(true)}>
        장바구니 열기
      </button>
      <Modal
        open={isOpen}
        onClose={() => {
          onClose?.();
          setIsOpen(false);
        }}
        title="장바구니"
        description="담은 상품을 확인하세요."
      >
        <button type="button">안쪽 버튼</button>
      </Modal>
    </>
  );
}

function openHarness() {
  const trigger = screen.getByRole('button', { name: '장바구니 열기' });
  trigger.focus();
  fireEvent.click(trigger);
  // 브라우저의 showModal()은 모달 안으로 포커스를 옮긴다. jsdom은 하지 않으므로 직접 옮긴다.
  screen.getByRole('button', { name: '안쪽 버튼' }).focus();
  return trigger;
}

describe('Modal', () => {
  it('닫혀 있으면 그리지 않는다', () => {
    render(<Modal open={false} onClose={vi.fn()} title="장바구니" />);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('제목과 설명으로 모달 이름·설명을 알린다', () => {
    render(<ModalHarness />);
    openHarness();

    const dialog = screen.getByRole('dialog', { name: '장바구니' });
    expect(dialog).toHaveAttribute('open');
    expect(dialog).toHaveAccessibleDescription('담은 상품을 확인하세요.');
  });

  it('Esc를 누르면 닫고, 열기 전에 포커스가 있던 버튼으로 포커스를 돌려준다', () => {
    const handleClose = vi.fn();
    render(<ModalHarness onClose={handleClose} />);
    const trigger = openHarness();
    expect(trigger).not.toHaveFocus();

    fireEvent.keyDown(screen.getByRole('button', { name: '안쪽 버튼' }), { key: 'Escape' });

    expect(handleClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('닫기 버튼으로 닫고 포커스를 돌려준다', () => {
    render(<ModalHarness />);
    const trigger = openHarness();

    fireEvent.click(screen.getByRole('button', { name: '닫기' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('딤(바깥)을 누르면 닫고, 패널 안을 누르면 닫지 않는다', () => {
    const handleClose = vi.fn();
    render(<Modal open onClose={handleClose} title="장바구니" description="설명" />);
    const dialog = screen.getByRole('dialog');
    const description = screen.getByText('설명');

    fireEvent.mouseDown(description);
    fireEvent.click(description);
    expect(handleClose).not.toHaveBeenCalled();

    // 패널 안에서 누르고 바깥에서 뗀 경우(글자 선택 등)도 닫지 않는다.
    fireEvent.mouseDown(description);
    fireEvent.click(dialog);
    expect(handleClose).not.toHaveBeenCalled();

    fireEvent.mouseDown(dialog);
    fireEvent.click(dialog);
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it('브라우저의 닫기 요청(cancel)은 막고 부모에 알린다', () => {
    const handleClose = vi.fn();
    render(<Modal open onClose={handleClose} title="장바구니" />);

    const cancelEvent = new Event('cancel', { cancelable: true });
    screen.getByRole('dialog').dispatchEvent(cancelEvent);

    expect(cancelEvent.defaultPrevented).toBe(true);
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it('열려 있는 동안 배경 스크롤을 막고 닫으면 되돌린다', () => {
    const { rerender } = render(<Modal open onClose={vi.fn()} title="장바구니" />);
    expect(document.documentElement.style.overflow).toBe('hidden');

    rerender(<Modal open={false} onClose={vi.fn()} title="장바구니" />);
    expect(document.documentElement.style.overflow).toBe('');
  });
});

describe('ModalFrame', () => {
  it('isDismissible이 false면 딤 클릭·Esc·닫기 요청(cancel)으로 닫지 않는다(결제 처리 중)', () => {
    const handleClose = vi.fn();
    render(
      <ModalFrame onClose={handleClose} labelledBy="frame-title" isDismissible={false}>
        <h2 id="frame-title">가상 결제 진행 중</h2>
      </ModalFrame>,
    );
    const dialog = screen.getByRole('dialog', { name: '가상 결제 진행 중' });

    fireEvent.mouseDown(dialog);
    fireEvent.click(dialog);
    fireEvent.keyDown(dialog, { key: 'Escape' });
    const cancelEvent = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(cancelEvent);

    expect(handleClose).not.toHaveBeenCalled();
    // 브라우저가 dialog를 직접 닫지 않게 기본 동작은 여전히 막는다.
    expect(cancelEvent.defaultPrevented).toBe(true);
    expect(dialog).toHaveAttribute('open');
  });
});

describe('ConfirmModal', () => {
  it('확인·취소 버튼이 각각의 함수를 부르고, Esc는 취소로 처리한다', () => {
    const handleConfirm = vi.fn();
    const handleCancel = vi.fn();
    render(
      <ConfirmModal
        open
        title="진열을 요청할까요?"
        description="요청하면 운영자가 검토합니다."
        onConfirm={handleConfirm}
        onCancel={handleCancel}
      />,
    );

    expect(screen.getByRole('dialog', { name: '진열을 요청할까요?' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '확인' }));
    expect(handleConfirm).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: '취소' }));
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(handleCancel).toHaveBeenCalledTimes(2);
  });

  it('버튼 문구를 바꿀 수 있다', () => {
    render(
      <ConfirmModal
        open
        title="삭제할까요?"
        confirmLabel="삭제"
        cancelLabel="그대로 두기"
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: '삭제' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '그대로 두기' })).toBeInTheDocument();
  });
});
