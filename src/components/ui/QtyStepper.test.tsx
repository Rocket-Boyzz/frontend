import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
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

  it('범위 끝(1·9)에서는 해당 버튼을 비활성으로 둔다', () => {
    const { unmount } = render(<ControlledStepper initialValue={1} />);
    expect(screen.getByRole('button', { name: '수량 줄이기' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '수량 늘리기' })).toBeEnabled();
    unmount();

    render(<ControlledStepper initialValue={QTY_STEPPER_MAX} />);
    expect(screen.getByRole('button', { name: '수량 늘리기' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '수량 줄이기' })).toBeEnabled();
  });

  it('ROC-37 줄이기 버튼 이름을 바꿀 수 있다(장바구니에서 0으로 줄여 빼기)', () => {
    render(
      <QtyStepper value={1} onChange={() => {}} min={0} decreaseLabel="감자칩 장바구니에서 빼기" />,
    );

    expect(screen.getByRole('button', { name: '감자칩 장바구니에서 빼기' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: '수량 줄이기' })).not.toBeInTheDocument();
  });
});
