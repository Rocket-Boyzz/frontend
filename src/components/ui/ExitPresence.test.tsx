import { act, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ExitPresence } from './ExitPresence';
import { EXIT_DURATION_MS, useIsExiting } from './exitPresenceContext';

/** jsdom에는 matchMedia가 없다. 동작 줄이기 설정 여부만 답한다. */
function stubReducedMotion(isReduced: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(prefers-reduced-motion: reduce)' && isReduced,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

function Label({ text }: { text: string }) {
  const isExiting = useIsExiting();
  return <p data-exiting={isExiting}>{text}</p>;
}

function Counter() {
  const [count, setCount] = useState(0);
  return (
    <button type="button" onClick={() => setCount((current) => current + 1)}>
      눌린 횟수 {count}
    </button>
  );
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

// TC 시나리오 없음: ROC-277 — 닫힐 때 퇴장 애니메이션(150ms) 동안 마운트를 유지하고, 동작 줄이기 설정이면 바로 뺀다.
describe('ExitPresence (ROC-277)', () => {
  it('ROC-277: 닫히면 퇴장 시간(150ms) 동안 마지막 내용을 퇴장 중으로 남기고, 그 뒤에 뺀다', () => {
    stubReducedMotion(false);
    const { rerender } = render(
      <ExitPresence show>
        <Label text="안녕하세요" />
      </ExitPresence>,
    );
    expect(screen.getByText('안녕하세요')).toHaveAttribute('data-exiting', 'false');

    // 닫힌 뒤 부모가 내용을 비워도(예: 상품이 null) 마지막 내용을 그린다.
    rerender(<ExitPresence show={false}>{null}</ExitPresence>);
    expect(screen.getByText('안녕하세요')).toHaveAttribute('data-exiting', 'true');

    act(() => vi.advanceTimersByTime(EXIT_DURATION_MS - 1));
    expect(screen.getByText('안녕하세요')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByText('안녕하세요')).not.toBeInTheDocument();
  });

  it('ROC-277: 동작 줄이기 설정이면 기다리지 않고 바로 뺀다', () => {
    stubReducedMotion(true);
    const { rerender } = render(
      <ExitPresence show>
        <Label text="안녕하세요" />
      </ExitPresence>,
    );

    rerender(<ExitPresence show={false}>{null}</ExitPresence>);

    expect(screen.queryByText('안녕하세요')).not.toBeInTheDocument();
  });

  it('ROC-277: matchMedia가 없는 환경(jsdom)에서도 바로 뺀다', () => {
    const { rerender } = render(
      <ExitPresence show>
        <Label text="안녕하세요" />
      </ExitPresence>,
    );

    rerender(<ExitPresence show={false}>{null}</ExitPresence>);

    expect(screen.queryByText('안녕하세요')).not.toBeInTheDocument();
  });

  it('ROC-277: 함수로 받으면 퇴장 중인지를 인자로 받는다', () => {
    stubReducedMotion(false);
    const { rerender } = render(
      <ExitPresence show>{(isExiting) => <p>{isExiting ? '퇴장' : '등장'}</p>}</ExitPresence>,
    );
    expect(screen.getByText('등장')).toBeInTheDocument();

    rerender(<ExitPresence show={false}>{() => null}</ExitPresence>);

    expect(screen.getByText('퇴장')).toBeInTheDocument();
  });

  it('ROC-277: 퇴장 중에 다시 열리면 안쪽 상태를 새로 시작한다', () => {
    stubReducedMotion(false);
    const { rerender } = render(
      <ExitPresence show>
        <Counter />
      </ExitPresence>,
    );
    act(() => screen.getByRole('button').click());
    expect(screen.getByRole('button', { name: '눌린 횟수 1' })).toBeInTheDocument();

    rerender(<ExitPresence show={false}>{null}</ExitPresence>);
    rerender(
      <ExitPresence show>
        <Counter />
      </ExitPresence>,
    );

    expect(screen.getByRole('button', { name: '눌린 횟수 0' })).toBeInTheDocument();
    // 다시 열렸으므로 지난 퇴장 타이머가 뺄 수 없다.
    act(() => vi.advanceTimersByTime(EXIT_DURATION_MS * 2));
    expect(screen.getByRole('button', { name: '눌린 횟수 0' })).toBeInTheDocument();
  });

  it('ROC-277: 두 겹으로 감싸면 바깥이 퇴장하는 동안 안쪽(show가 true)도 퇴장 중으로 알린다', () => {
    stubReducedMotion(false);
    const { rerender } = render(
      <ExitPresence show>
        <ExitPresence show>
          <Label text="안녕하세요" />
        </ExitPresence>
      </ExitPresence>,
    );
    expect(screen.getByText('안녕하세요')).toHaveAttribute('data-exiting', 'false');

    rerender(
      <ExitPresence show={false}>
        <ExitPresence show>
          <Label text="안녕하세요" />
        </ExitPresence>
      </ExitPresence>,
    );

    expect(screen.getByText('안녕하세요')).toHaveAttribute('data-exiting', 'true');
    act(() => vi.advanceTimersByTime(EXIT_DURATION_MS));
    expect(screen.queryByText('안녕하세요')).not.toBeInTheDocument();
  });
});
