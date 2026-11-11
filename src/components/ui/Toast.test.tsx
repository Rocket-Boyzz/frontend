import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Toast, TOAST_DEFAULT_DURATION_MS, TOAST_DEFAULT_PLACEMENT } from './Toast';

describe('Toast', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('알림 영역은 닫혀 있어도 미리 그려 두어 새 문구를 읽게 한다', () => {
    const { rerender } = render(<Toast open={false} message="로그아웃했어요" onClose={vi.fn()} />);

    const status = screen.getByRole('status');
    expect(status).toBeEmptyDOMElement();

    rerender(<Toast open message="로그아웃했어요" onClose={vi.fn()} />);
    expect(screen.getByRole('status')).toBe(status);
    expect(status).toHaveTextContent('로그아웃했어요');
  });

  it('기본 위치는 하단 가운데 48px이고, 화면에서 위치 클래스를 바꿀 수 있다', () => {
    const { rerender } = render(<Toast open message="저장했어요" onClose={vi.fn()} />);
    expect(screen.getByRole('status')).toHaveClass(...TOAST_DEFAULT_PLACEMENT.split(' '));

    rerender(
      <Toast
        open
        message="저장했어요"
        onClose={vi.fn()}
        placementClassName="inset-x-4 bottom-25"
      />,
    );
    expect(screen.getByRole('status')).toHaveClass('bottom-25');
    expect(screen.getByRole('status')).not.toHaveClass('bottom-12');
  });

  it('체크 표시는 읽지 않는다', () => {
    render(<Toast open message="저장했어요" onClose={vi.fn()} />);

    expect(document.querySelector('[data-icon="check"]')).toHaveAttribute('aria-hidden', 'true');
  });

  it('기본 표시 시간이 지나면 onClose를 부른다', () => {
    const handleClose = vi.fn();
    render(<Toast open message="저장했어요" onClose={handleClose} />);

    act(() => vi.advanceTimersByTime(TOAST_DEFAULT_DURATION_MS - 1));
    expect(handleClose).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it('표시 시간을 바꿀 수 있고, null이면 자동으로 닫지 않는다', () => {
    const handleClose = vi.fn();
    const { rerender } = render(
      <Toast open message="저장했어요" onClose={handleClose} durationMs={1000} />,
    );
    act(() => vi.advanceTimersByTime(1000));
    expect(handleClose).toHaveBeenCalledTimes(1);

    rerender(<Toast open={false} message="저장했어요" onClose={handleClose} durationMs={null} />);
    rerender(<Toast open message="저장했어요" onClose={handleClose} durationMs={null} />);
    act(() => vi.advanceTimersByTime(60_000));
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it('부모가 다시 그려져 onClose가 바뀌어도 표시 시간을 다시 세지 않는다', () => {
    const firstClose = vi.fn();
    const latestClose = vi.fn();
    const { rerender } = render(
      <Toast open message="저장했어요" onClose={firstClose} durationMs={1000} />,
    );

    act(() => vi.advanceTimersByTime(600));
    rerender(<Toast open message="저장했어요" onClose={latestClose} durationMs={1000} />);
    act(() => vi.advanceTimersByTime(400));

    expect(firstClose).not.toHaveBeenCalled();
    expect(latestClose).toHaveBeenCalledTimes(1);
  });
});
