import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Checkbox } from './Checkbox';

const AGREEMENT = '실제 돈이 나가지 않는 가상 결제임을 확인했습니다.';
const AGREEMENT_ERROR = '주문 내용과 가상 결제 안내를 확인하고 동의해 주세요.';

describe('Checkbox', () => {
  it('문구를 눌러 체크할 수 있다', () => {
    const handleChange = vi.fn();
    render(<Checkbox label={AGREEMENT} onChange={handleChange} />);

    const checkbox = screen.getByRole('checkbox', { name: AGREEMENT });
    expect(checkbox).not.toBeChecked();
    fireEvent.click(screen.getByText(AGREEMENT));
    expect(checkbox).toBeChecked();
    expect(handleChange).toHaveBeenCalledTimes(1);
  });

  it('오류 문구를 체크 상자와 연결하고 오류 안내로 알린다', () => {
    render(<Checkbox label={AGREEMENT} errorMessage={AGREEMENT_ERROR} />);

    const checkbox = screen.getByRole('checkbox', { name: AGREEMENT });
    expect(checkbox).toHaveAttribute('aria-invalid', 'true');
    expect(checkbox).toHaveAccessibleDescription(AGREEMENT_ERROR);
    expect(screen.getByRole('alert')).toHaveTextContent(AGREEMENT_ERROR);
  });

  it('오류가 없으면 오류 상태가 아니다', () => {
    render(<Checkbox label={AGREEMENT} />);

    expect(screen.getByRole('checkbox')).not.toHaveAttribute('aria-invalid');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('비활성이면 바꿀 수 없다', () => {
    render(<Checkbox label="확인 항목" disabled />);

    const checkbox = screen.getByRole('checkbox', { name: '확인 항목' });
    expect(checkbox).toBeDisabled();
    // jsdom은 비활성 input에 직접 보낸 click도 체크를 바꾸므로, 실제 사용처럼 문구를 누른다.
    fireEvent.click(screen.getByText('확인 항목'));
    expect(checkbox).not.toBeChecked();
  });
});
