import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INSIGHT_RETRY_WAIT_MS, useRetryCooldown } from './useRetryCooldown';

/*
 * TC 시나리오 없음: ROC-64 — 실패한 뒤 같은 상품·기간의 다시 시도는 30초 동안 막히고, 30초가 지나면 저절로 풀린다(qa 시나리오 추가 요청).
 */

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('ROC-64 실패 후 다시 시도 대기(useRetryCooldown)', () => {
  it('실패를 알리면 30초 동안 그 상품·기간만 기다리는 중이고, 30초가 지나면 저절로 풀린다', () => {
    const { result } = renderHook(() => useRetryCooldown());
    expect(result.current.isWaiting('p1|a|b')).toBe(false);

    act(() => result.current.start('p1|a|b'));
    expect(result.current.isWaiting('p1|a|b')).toBe(true);
    expect(result.current.isWaiting('p2|a|b')).toBe(false);

    act(() => {
      vi.advanceTimersByTime(INSIGHT_RETRY_WAIT_MS - 1);
    });
    expect(result.current.isWaiting('p1|a|b')).toBe(true);
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.isWaiting('p1|a|b')).toBe(false);
  });

  it('대기 시간은 30초다', () => {
    expect(INSIGHT_RETRY_WAIT_MS).toBe(30_000);
  });

  it('상품·기간마다 따로 센다. 다른 조합이 먼저 풀려도 이 조합의 남은 대기는 지킨다', () => {
    const { result } = renderHook(() => useRetryCooldown());
    act(() => result.current.start('p1|a|b'));
    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    act(() => result.current.start('p2|a|b'));

    act(() => {
      vi.advanceTimersByTime(20_000);
    });
    expect(result.current.isWaiting('p1|a|b')).toBe(false);
    expect(result.current.isWaiting('p2|a|b')).toBe(true);

    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(result.current.isWaiting('p2|a|b')).toBe(false);
  });

  it('같은 조합이 다시 실패하면 그 시점부터 30초를 다시 센다(이전 타이머가 일찍 풀지 않는다)', () => {
    const { result } = renderHook(() => useRetryCooldown());
    act(() => result.current.start('p1|a|b'));
    act(() => {
      vi.advanceTimersByTime(20_000);
    });
    act(() => result.current.start('p1|a|b'));

    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(result.current.isWaiting('p1|a|b')).toBe(true);
    act(() => {
      vi.advanceTimersByTime(20_000);
    });
    expect(result.current.isWaiting('p1|a|b')).toBe(false);
  });

  it('화면을 떠나면 타이머를 지운다', () => {
    const { result, unmount } = renderHook(() => useRetryCooldown());
    act(() => result.current.start('p1|a|b'));
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
