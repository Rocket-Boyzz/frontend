import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthPanelConsumer } from './AuthPanelConsumer';

/** 그림 칸이 받은 높이를 정하고, ResizeObserver 알림을 직접 보낸다. jsdom에는 둘 다 없다. */
function stubSlotHeight() {
  let height = 400;
  const callbacks: Array<() => void> = [];
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        callbacks.push(callback);
      }
      observe() {}
      disconnect() {}
    },
  );
  const original = HTMLElement.prototype.getBoundingClientRect;
  HTMLElement.prototype.getBoundingClientRect = function getBoundingClientRect(this: HTMLElement) {
    return this.hasAttribute('data-stage-slot')
      ? ({ height, width: 508 } as DOMRect)
      : original.call(this);
  };
  return {
    setHeight(next: number) {
      height = next;
    },
    resizeTo(next: number) {
      height = next;
      act(() => callbacks.forEach((callback) => callback()));
    },
    restore() {
      HTMLElement.prototype.getBoundingClientRect = original;
    },
  };
}

let stub: ReturnType<typeof stubSlotHeight>;

beforeEach(() => {
  stub = stubSlotHeight();
});

afterEach(() => {
  stub.restore();
  vi.unstubAllGlobals();
});

function stageOf(container: HTMLElement) {
  const slot = container.querySelector<HTMLElement>('[data-stage-slot]');
  const stage = slot?.firstElementChild as HTMLElement;
  return { slot: slot as HTMLElement, stage };
}

// TC 시나리오 없음: ROC-277 — 소비자 로그인 패널 그림은 남는 높이에 맞춰 원래 비율 그대로 줄어들고, Figma 높이 이상에서는 커지지 않으며, 너무 작아지면 보이지 않게 한다. 실제 픽셀은 브라우저에서 확인한다.
describe('AuthPanelConsumer 그림 높이 맞춤 (ROC-277)', () => {
  it('ROC-277: 칸이 400 이상이면 축소하지 않는다(1440×900 Figma 그대로)', () => {
    const { container } = render(<AuthPanelConsumer title="제목" sub="설명" />);

    stub.resizeTo(400);
    expect(stageOf(container).stage.style.scale).toBe('');
    // 399.7처럼 반 픽셀 안쪽 오차도 원래 크기다.
    stub.resizeTo(399.7);
    expect(stageOf(container).stage.style.scale).toBe('');
    // 더 큰 칸에서도 키우지 않는다.
    stub.resizeTo(560);
    expect(stageOf(container).stage.style.scale).toBe('');
  });

  it('ROC-277: 첫 렌더 직후, ResizeObserver 알림이 오기 전에도 배율이 칸 높이에 맞는다(첫 프레임부터 축소)', () => {
    stub.setHeight(260);

    const { container } = render(<AuthPanelConsumer title="제목" sub="설명" />);

    expect(stageOf(container).stage.style.scale).toBe('0.65');
  });

  it('ROC-277: 칸이 400보다 작으면 칸 높이/400 배율로 위쪽 가운데 기준 축소한다', () => {
    const { container } = render(<AuthPanelConsumer title="제목" sub="설명" />);

    stub.resizeTo(260);

    const { slot, stage } = stageOf(container);
    expect(stage.style.scale).toBe('0.65');
    expect(stage).toHaveClass('origin-top');
    expect(slot).not.toHaveClass('invisible');
  });

  it('ROC-277: 배율이 0.35(칸 140) 아래가 되면 그림을 보이지 않게 하되 칸은 두어, 높이가 늘면 바로 돌아온다', () => {
    const { container } = render(<AuthPanelConsumer title="제목" sub="설명" />);

    stub.resizeTo(139);
    expect(stageOf(container).slot).toHaveClass('invisible');

    stub.resizeTo(140);
    expect(stageOf(container).slot).not.toHaveClass('invisible');
    expect(stageOf(container).stage.style.scale).toBe('0.35');
  });

  it('ROC-277: ResizeObserver가 없는 환경에서도 오류 없이 원래 크기로 그린다', () => {
    vi.unstubAllGlobals();

    const { container } = render(<AuthPanelConsumer title="제목" sub="설명" />);

    expect(stageOf(container).stage.style.scale).toBe('');
    expect(stageOf(container).slot).not.toHaveClass('invisible');
  });
});
