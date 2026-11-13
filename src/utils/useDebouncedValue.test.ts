import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDebouncedValue } from './useDebouncedValue';

/*
 * TC 시나리오 없음: ROC-291 — 검색창에 입력하는 동안에는 요청을 보내지 않고, 입력이 멈춘 뒤 마지막 값으로 한 번만 찾는다.
 */

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useDebouncedValue', () => {
  it('ROC-291: 처음 값은 바로 돌려주고, 값이 바뀌면 지연 시간이 지난 뒤에야 바뀐 값을 돌려준다', () => {
    const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 300), {
      initialProps: { value: 'a' },
    });
    expect(result.current).toBe('a');

    rerender({ value: 'ab' });
    expect(result.current).toBe('a');
    act(() => {
      vi.advanceTimersByTime(299);
    });
    expect(result.current).toBe('a');
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current).toBe('ab');
  });

  it('ROC-291: 지연 안에 값이 또 바뀌면 시간을 다시 재고 마지막 값만 돌려준다', () => {
    const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 300), {
      initialProps: { value: '' },
    });

    rerender({ value: '라' });
    act(() => {
      vi.advanceTimersByTime(200);
    });
    rerender({ value: '라면' });
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(result.current).toBe('');
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(result.current).toBe('라면');
  });
});
