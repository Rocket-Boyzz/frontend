import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDeliveryNow } from './useDeliveryNow';

const T0 = Date.parse('2026-10-28T05:22:00.000Z');

function createdSecondsAgo(seconds: number): string {
  return new Date(T0 - seconds * 1000).toISOString();
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useDeliveryNow(ROC-39, 공통 ADR-051 결정 3: 도착하지 않은 주문이 있는 동안 1초마다 갱신)', () => {
  it('도착하지 않은 주문이 있으면 1초마다 현재 시각을 갱신한다', () => {
    const { result } = renderHook(() => useDeliveryNow([createdSecondsAgo(0)]));
    expect(result.current).toBe(T0);

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current).toBe(T0 + 1000);

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(result.current).toBe(T0 + 3000);
  });

  it('모든 주문이 도착하면 타이머를 멈춘다', () => {
    // 36초 지난 주문: 2초 뒤(38초) 도착한다.
    const { result } = renderHook(() => useDeliveryNow([createdSecondsAgo(36)]));
    expect(vi.getTimerCount()).toBe(1);

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(result.current).toBe(T0 + 2000);
    expect(vi.getTimerCount()).toBe(0);

    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    // 멈춘 뒤에는 시각이 더 바뀌지 않는다.
    expect(result.current).toBe(T0 + 2000);
  });

  it('처음부터 모두 도착한 주문이거나 주문이 없으면 타이머를 만들지 않는다', () => {
    renderHook(() => useDeliveryNow([createdSecondsAgo(60), createdSecondsAgo(3600)]));
    renderHook(() => useDeliveryNow([]));

    expect(vi.getTimerCount()).toBe(0);
  });

  it('도착한 주문 사이에 도착하지 않은 주문이 하나라도 있으면 계속 갱신한다', () => {
    renderHook(() => useDeliveryNow([createdSecondsAgo(3600), createdSecondsAgo(5)]));

    expect(vi.getTimerCount()).toBe(1);
  });

  it('now를 고정하면 그 값을 돌려주고 타이머를 돌리지 않는다', () => {
    const fixed = T0 - 500_000;
    const { result } = renderHook(() => useDeliveryNow([createdSecondsAgo(0)], fixed));

    expect(result.current).toBe(fixed);
    expect(vi.getTimerCount()).toBe(0);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(result.current).toBe(fixed);
  });

  it('언마운트하면 타이머를 정리한다', () => {
    const { unmount } = renderHook(() => useDeliveryNow([createdSecondsAgo(0)]));
    expect(vi.getTimerCount()).toBe(1);

    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });
});
