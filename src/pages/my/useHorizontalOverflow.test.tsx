import { act, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useHorizontalOverflow } from './useHorizontalOverflow';

// TC 시나리오 없음: ROC-315 — 가로 스크롤 영역이 실제로 넘칠 때만 Tab 정지점으로 두기 위한 넘침 측정.
function Probe({ measureKey = 0 }: { measureKey?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const isOverflowing = useHorizontalOverflow(ref, measureKey);
  return (
    <div ref={ref} data-testid="area">
      {isOverflowing ? '넘침' : '안 넘침'}
    </div>
  );
}

let widths = { scrollWidth: 0, clientWidth: 0 };
const originalScrollWidth = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollWidth');
const originalClientWidth = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth');

function mockWidths(next: typeof widths) {
  widths = next;
  Object.defineProperty(Element.prototype, 'scrollWidth', {
    configurable: true,
    get: () => widths.scrollWidth,
  });
  Object.defineProperty(Element.prototype, 'clientWidth', {
    configurable: true,
    get: () => widths.clientWidth,
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  if (originalScrollWidth)
    Object.defineProperty(Element.prototype, 'scrollWidth', originalScrollWidth);
  if (originalClientWidth)
    Object.defineProperty(Element.prototype, 'clientWidth', originalClientWidth);
});

describe('useHorizontalOverflow(ROC-315)', () => {
  it('처음 그리기 전에 한 번 재서 scrollWidth가 clientWidth보다 크면 넘친다', () => {
    mockWidths({ scrollWidth: 492, clientWidth: 310 });

    render(<Probe />);

    expect(screen.getByTestId('area')).toHaveTextContent('넘침');
  });

  it('같거나 작으면 넘치지 않는다', () => {
    mockWidths({ scrollWidth: 310, clientWidth: 310 });

    render(<Probe />);

    expect(screen.getByTestId('area')).toHaveTextContent('안 넘침');
  });

  it('measureKey가 바뀌면 다시 잰다', () => {
    mockWidths({ scrollWidth: 492, clientWidth: 310 });
    const { rerender } = render(<Probe measureKey={2} />);
    expect(screen.getByTestId('area')).toHaveTextContent('넘침');

    mockWidths({ scrollWidth: 240, clientWidth: 310 });
    rerender(<Probe measureKey={1} />);

    expect(screen.getByTestId('area')).toHaveTextContent('안 넘침');
  });

  it('요소 크기가 바뀌면(ResizeObserver) 다시 재고, 사라지면 관찰을 멈춘다', () => {
    let notify: () => void = () => {};
    const disconnect = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          notify = callback;
        }
        observe() {}
        disconnect = disconnect;
      },
    );
    mockWidths({ scrollWidth: 240, clientWidth: 1118 });
    const { unmount } = render(<Probe />);
    expect(screen.getByTestId('area')).toHaveTextContent('안 넘침');

    mockWidths({ scrollWidth: 492, clientWidth: 310 });
    act(() => notify());

    expect(screen.getByTestId('area')).toHaveTextContent('넘침');
    unmount();
    expect(disconnect).toHaveBeenCalled();
  });
});
