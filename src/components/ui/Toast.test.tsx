import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Toast, ToastBubble, TOAST_DEFAULT_DURATION_MS, TOAST_DEFAULT_PLACEMENT } from './Toast';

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

// TC 시나리오 없음: ROC-277 — 토스트가 닫힐 때 퇴장 애니메이션(150ms) 동안 문구를 남기고, 동작 줄이기 설정이면 바로 뺀다.
describe('Toast 등장·퇴장 (ROC-277)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  function stubReducedMotion(isReduced: boolean) {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)' && isReduced,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
  }

  it('ROC-277: 닫히면 150ms 동안 문구를 퇴장 중으로 남기고 눌리지 않게 한 뒤 뺀다', () => {
    stubReducedMotion(false);
    const { rerender } = render(<Toast open message="저장했어요" onClose={vi.fn()} />);
    const bubble = screen.getByText('저장했어요').parentElement;
    expect(bubble).not.toHaveAttribute('data-closing');
    expect(bubble).toHaveClass('pointer-events-auto');

    // 부모가 문구를 비워도(message="") 마지막 문구를 그린다.
    rerender(<Toast open={false} message="" onClose={vi.fn()} />);
    expect(screen.getByRole('status')).toHaveTextContent('저장했어요');
    expect(screen.getByText('저장했어요').parentElement).toHaveAttribute('data-closing');
    expect(screen.getByText('저장했어요').parentElement).toHaveClass('pointer-events-none');

    act(() => vi.advanceTimersByTime(150));
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('ROC-277: 동작 줄이기 설정이면 닫힐 때 바로 뺀다', () => {
    stubReducedMotion(true);
    const { rerender } = render(<Toast open message="저장했어요" onClose={vi.fn()} />);

    rerender(<Toast open={false} message="저장했어요" onClose={vi.fn()} />);

    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });
});

// TC 시나리오 없음: ROC-332 — Toast 말풍선을 알림 영역 없이 장식으로 단독으로 쓸 수 있고, animated=false면 등장 애니메이션이 없다.
describe('ToastBubble(장식용 단독 사용)', () => {
  it('ROC-332: 알림 영역 없이 말풍선만 그리고, animated=false면 등장 애니메이션이 없다', () => {
    render(<ToastBubble message="장바구니에 담았어요" showIcon animated={false} />);

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    const bubble = screen.getByText('장바구니에 담았어요').parentElement;
    expect(bubble).toHaveClass('bg-ink');
    expect(bubble?.className).not.toMatch(/animate-pop-in/);
  });

  it('ROC-332: 기본은 등장 애니메이션이 붙는다', () => {
    render(<ToastBubble message="저장했어요" showIcon />);

    expect(screen.getByText('저장했어요').parentElement?.className).toMatch(/animate-pop-in/);
  });
});
