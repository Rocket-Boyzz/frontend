import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { QTY_STEPPER_MAX, QtyStepper } from './QtyStepper';

function ControlledStepper({ initialValue }: { initialValue: number }) {
  const [value, setValue] = useState(initialValue);
  return <QtyStepper value={value} onChange={setValue} />;
}

describe('QtyStepper', () => {
  it('수량을 늘리고 줄인다', () => {
    render(<ControlledStepper initialValue={1} />);

    fireEvent.click(screen.getByRole('button', { name: '수량 늘리기' }));
    fireEvent.click(screen.getByRole('button', { name: '수량 늘리기' }));
    expect(screen.getByRole('group', { name: '수량' })).toHaveTextContent('3');

    fireEvent.click(screen.getByRole('button', { name: '수량 줄이기' }));
    expect(screen.getByRole('group', { name: '수량' })).toHaveTextContent('2');
  });

  it('ROC-37 수량 상한은 가상 주문 API와 같은 99다', () => {
    expect(QTY_STEPPER_MAX).toBe(99);
  });

  it('ROC-37 9를 넘어도 99까지는 늘릴 수 있다', () => {
    render(<ControlledStepper initialValue={9} />);
    fireEvent.click(screen.getByRole('button', { name: '수량 늘리기' }));
    expect(screen.getByRole('group', { name: '수량' })).toHaveTextContent('10');
  });

  // TC 시나리오 없음: ROC-273 — 수량 범위 끝(1·99)에 닿아도 버튼이 disabled가 아니라 aria-disabled라 포커스를 잃지 않는다(WCAG 2.4.3)
  it('ROC-273: 범위 끝(1·99)에서는 해당 버튼을 aria-disabled로 알리고 누를 수 없다', () => {
    const { unmount } = render(<ControlledStepper initialValue={1} />);
    expect(screen.getByRole('button', { name: '수량 줄이기' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(screen.getByRole('button', { name: '수량 줄이기' })).toBeEnabled();
    expect(screen.getByRole('button', { name: '수량 늘리기' })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: '수량 줄이기' }));
    expect(screen.getByRole('group', { name: '수량' })).toHaveTextContent('1');
    unmount();

    render(<ControlledStepper initialValue={QTY_STEPPER_MAX} />);
    expect(screen.getByRole('button', { name: '수량 늘리기' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: '수량 늘리기' }));
    expect(screen.getByRole('group', { name: '수량' })).toHaveTextContent('99');
    expect(screen.getByRole('button', { name: '수량 줄이기' })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('ROC-273: 줄이다가 최솟값(1)에 닿아도 포커스가 줄이기 버튼에 남는다', () => {
    render(<ControlledStepper initialValue={2} />);
    const decrease = screen.getByRole('button', { name: '수량 줄이기' });
    decrease.focus();
    fireEvent.click(decrease);

    expect(screen.getByRole('group', { name: '수량' })).toHaveTextContent('1');
    expect(decrease).toHaveAttribute('aria-disabled', 'true');
    expect(decrease).toHaveFocus();
  });

  it('ROC-273: 전체를 막으면(disabled) 두 버튼 모두 눌러도 바뀌지 않는다', () => {
    const handleChange = vi.fn();
    render(<QtyStepper value={5} onChange={handleChange} disabled />);

    fireEvent.click(screen.getByRole('button', { name: '수량 늘리기' }));
    fireEvent.click(screen.getByRole('button', { name: '수량 줄이기' }));
    expect(handleChange).not.toHaveBeenCalled();
  });

  it('ROC-37 줄이기 버튼 이름을 바꿀 수 있다(장바구니에서 0으로 줄여 빼기)', () => {
    render(
      <QtyStepper value={1} onChange={() => {}} min={0} decreaseLabel="감자칩 장바구니에서 빼기" />,
    );

    expect(screen.getByRole('button', { name: '감자칩 장바구니에서 빼기' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: '수량 줄이기' })).not.toBeInTheDocument();
  });
});
