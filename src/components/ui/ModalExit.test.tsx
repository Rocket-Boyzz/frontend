import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import { CheckoutModal } from '../checkout/CheckoutModal';
import { OrderCompleteModal } from '../checkout/OrderCompleteModal';
import { EXIT_DURATION_MS } from './exitPresenceContext';
import { ExitPresence } from './ExitPresence';
import { Modal, ModalFrame } from './Modal';

/** jsdom에는 matchMedia가 없다. 동작 줄이기 설정 여부만 답한다. */
function stubReducedMotion(isReduced: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(prefers-reduced-motion: reduce)' && isReduced,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.documentElement.style.overflow = '';
});

function Harness({ onClose }: { onClose: () => void }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setIsOpen(true)}>
        열기
      </button>
      <Modal
        open={isOpen}
        onClose={() => {
          onClose();
          setIsOpen(false);
        }}
        title="장바구니"
      >
        <button type="button">안쪽 버튼</button>
      </Modal>
    </>
  );
}

function open() {
  const trigger = screen.getByRole('button', { name: '열기' });
  trigger.focus();
  fireEvent.click(trigger);
  screen.getByRole('button', { name: '안쪽 버튼' }).focus();
  return trigger;
}

// TC 시나리오 없음: ROC-277 — 모달이 닫힐 때 퇴장 애니메이션(150ms) 동안 남아 있어도 포커스 복귀·닫기 요청·배경 스크롤 잠금이 어긋나지 않는다.
describe('Modal 퇴장 (ROC-277)', () => {
  it('ROC-277: 닫으면 150ms 동안 퇴장 중으로 남고, 그 뒤에 빠지며 포커스가 열었던 버튼으로 돌아간다', () => {
    stubReducedMotion(false);
    render(<Harness onClose={vi.fn()} />);
    const trigger = open();

    fireEvent.keyDown(screen.getByRole('button', { name: '안쪽 버튼' }), { key: 'Escape' });

    const dialog = screen.getByRole('dialog', { name: '장바구니' });
    expect(dialog).toHaveAttribute('data-closing');
    expect(trigger).not.toHaveFocus();
    // 배경 스크롤은 퇴장이 끝날 때까지 잠겨 있다.
    expect(document.documentElement.style.overflow).toBe('hidden');

    act(() => vi.advanceTimersByTime(EXIT_DURATION_MS));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    expect(document.documentElement.style.overflow).toBe('');
  });

  it('ROC-277: 퇴장 중에는 Esc·딤 클릭으로 닫기를 다시 요청하지 않는다', () => {
    stubReducedMotion(false);
    const handleClose = vi.fn();
    render(<Harness onClose={handleClose} />);
    open();
    fireEvent.click(screen.getByRole('button', { name: '닫기' }));
    expect(handleClose).toHaveBeenCalledTimes(1);

    const dialog = screen.getByRole('dialog', { name: '장바구니' });
    fireEvent.keyDown(dialog, { key: 'Escape' });
    fireEvent.mouseDown(dialog);
    fireEvent.click(dialog);

    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it('ROC-277: 동작 줄이기 설정이면 닫는 즉시 빠지고 포커스가 돌아간다', () => {
    stubReducedMotion(true);
    render(<Harness onClose={vi.fn()} />);
    const trigger = open();

    fireEvent.click(screen.getByRole('button', { name: '닫기' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('ROC-277: 애니메이션 클래스는 동작 줄이기 설정이 아닐 때만 걸린다(motion-safe)', () => {
    stubReducedMotion(false);
    render(<Harness onClose={vi.fn()} />);
    open();

    const classNames = screen.getByRole('dialog', { name: '장바구니' }).className.split(' ');

    expect(classNames).toContain('motion-safe:animate-pop-in');
    expect(classNames).toContain('motion-safe:backdrop:animate-dim-in');
    expect(classNames).toContain('motion-safe:data-closing:animate-pop-out');
    // motion-safe 없이 걸린 애니메이션 클래스가 없어야 한다.
    expect(
      classNames.filter((name) => /(^|:)animate-/.test(name) && !name.startsWith('motion-safe:')),
    ).toEqual([]);
  });
});

function StackedHarness() {
  const [step, setStep] = useState<'none' | 'first' | 'second'>('none');
  return (
    <>
      <button type="button" onClick={() => setStep('first')}>
        열기
      </button>
      <ExitPresence show={step === 'first'}>
        <ModalFrame onClose={() => setStep('none')} labelledBy="first-title">
          <div>
            <h2 id="first-title">첫째 모달</h2>
            <button type="button" onClick={() => setStep('second')}>
              둘째로
            </button>
          </div>
        </ModalFrame>
      </ExitPresence>
      <ExitPresence show={step === 'second'}>
        <ModalFrame onClose={() => setStep('none')} labelledBy="second-title">
          <div>
            <h2 id="second-title">둘째 모달</h2>
            <button type="button" onClick={() => setStep('none')}>
              둘째 닫기
            </button>
          </div>
        </ModalFrame>
      </ExitPresence>
    </>
  );
}

describe('모달이 이어서 열릴 때 (장바구니 → 결제 모달, ROC-277)', () => {
  it('ROC-277: 앞 모달이 퇴장하는 동안 새 모달이 열려도 배경 스크롤 잠금과 포커스 복귀 대상을 이어받는다', () => {
    stubReducedMotion(false);
    render(<StackedHarness />);
    const trigger = screen.getByRole('button', { name: '열기' });
    trigger.focus();
    fireEvent.click(trigger);
    screen.getByRole('button', { name: '둘째로' }).focus();

    fireEvent.click(screen.getByRole('button', { name: '둘째로' }));
    // 앞 모달은 퇴장 중, 새 모달은 열려 있다.
    expect(screen.getAllByRole('dialog', { hidden: true })).toHaveLength(2);

    act(() => vi.advanceTimersByTime(EXIT_DURATION_MS));
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    // 앞 모달이 빠져도 새 모달 위에서 배경이 풀리지 않는다.
    expect(document.documentElement.style.overflow).toBe('hidden');

    fireEvent.click(screen.getByRole('button', { name: '둘째 닫기' }));
    act(() => vi.advanceTimersByTime(EXIT_DURATION_MS));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.documentElement.style.overflow).toBe('');
    // 새 모달이 사라질 앞 모달의 버튼이 아니라 처음 연 버튼으로 돌려준다.
    expect(trigger).toHaveFocus();
  });
});

// TC 시나리오 없음: ROC-277 — 안에서 이미 ExitPresence를 쓰는 모달(CheckoutModal·OrderCompleteModal)을 쓰는 쪽에서 한 번 더 감싸도 바깥이 퇴장하는 동안 퇴장 상태가 모달에 전해진다.
describe('ExitPresence를 두 겹으로 감싼 모달 (ROC-277)', () => {
  function NestedCheckout({ onClose }: { onClose: () => void }) {
    const [isShown, setIsShown] = useState(true);
    return (
      <ExitPresence show={isShown}>
        {isShown && (
          <CheckoutModal
            open
            items={[]}
            onClose={() => {
              onClose();
              setIsShown(false);
            }}
          />
        )}
      </ExitPresence>
    );
  }

  it('ROC-277: 바깥이 퇴장하는 동안 결제 모달에 data-closing이 붙고 닫기를 다시 요청하지 않는다', () => {
    stubReducedMotion(false);
    const handleClose = vi.fn();
    render(<NestedCheckout onClose={handleClose} />);
    expect(screen.getByRole('dialog')).not.toHaveAttribute('data-closing');

    fireEvent.click(screen.getByRole('button', { name: '닫기' }));

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('data-closing');
    fireEvent.keyDown(dialog, { key: 'Escape' });
    fireEvent.mouseDown(dialog);
    fireEvent.click(dialog);
    expect(handleClose).toHaveBeenCalledTimes(1);

    act(() => vi.advanceTimersByTime(EXIT_DURATION_MS));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('ROC-277: 주문 완료 모달도 바깥이 퇴장하는 동안 data-closing이 붙는다', () => {
    stubReducedMotion(false);
    function NestedOrderComplete() {
      const [order, setOrder] = useState<{ orderNo: string; totalAmount: number } | null>({
        orderNo: 'A-1',
        totalAmount: 0,
      });
      return (
        <ExitPresence show={order !== null}>
          {order && <OrderCompleteModal open order={order} onClose={() => setOrder(null)} />}
        </ExitPresence>
      );
    }
    renderInRouter(<NestedOrderComplete />);

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

    // order가 null이 된 뒤에도 마지막 주문 내용을 그리고, 퇴장 중임을 알린다.
    expect(screen.getByRole('dialog')).toHaveAttribute('data-closing');
    expect(screen.getByRole('heading', { name: '가상 주문이 완료됐어요' })).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(EXIT_DURATION_MS));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
