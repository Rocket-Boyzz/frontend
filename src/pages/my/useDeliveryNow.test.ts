import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DELIVERY_STAGE_AFTER_MS } from './deliveryStatus';
import { useDeliveryNow } from './useDeliveryNow';

const T0 = Date.parse('2026-10-28T05:22:00.000Z');
const { packing, departed, shipping, arrived } = DELIVERY_STAGE_AFTER_MS;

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

describe('useDeliveryNow(ROC-39·ROC-293, 공통 ADR-051 결정 3: 도착하지 않은 주문이 있는 동안 갱신하고 모두 도착하면 멈춘다)', () => {
  it('다음 단계 전환 시각에 맞춰 현재 시각을 갱신한다(전환 사이에는 갱신하지 않는다)', () => {
    const { result } = renderHook(() => useDeliveryNow([createdSecondsAgo(0)]));
    expect(result.current).toBe(T0);

    // 전환(3.5초) 전에는 그대로이고, 전환 시각에 정확히 한 번 갱신된다(1초 주기였다면 최대 1초 늦는다).
    act(() => {
      vi.advanceTimersByTime(packing - 1);
    });
    expect(result.current).toBe(T0);
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current).toBe(T0 + packing);

    act(() => {
      vi.advanceTimersByTime(departed - packing);
    });
    expect(result.current).toBe(T0 + departed);
    act(() => {
      vi.advanceTimersByTime(shipping - departed);
    });
    expect(result.current).toBe(T0 + shipping);
  });

  it('모든 주문이 도착하면 타이머를 멈춘다', () => {
    // 36초 지난 주문은 이미 도착했으니, 도착 직전인 주문(13초 지남)으로 확인한다.
    const { result } = renderHook(() => useDeliveryNow([createdSecondsAgo(13)]));
    expect(vi.getTimerCount()).toBe(1);

    act(() => {
      vi.advanceTimersByTime(arrived - 13_000);
    });
    expect(result.current).toBe(T0 + arrived - 13_000);
    expect(vi.getTimerCount()).toBe(0);

    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    // 멈춘 뒤에는 시각이 더 바뀌지 않는다.
    expect(result.current).toBe(T0 + arrived - 13_000);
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

  it('주문이 여럿이면 그중 가장 이른 다음 전환 시각에 갱신한다', () => {
    // 5초 지난 주문은 2초 뒤(7초) 배송 출발, 0초 주문은 3.5초 뒤 상품 담는 중이다.
    const { result } = renderHook(() =>
      useDeliveryNow([createdSecondsAgo(0), createdSecondsAgo(5), createdSecondsAgo(3600)]),
    );

    act(() => {
      vi.advanceTimersByTime(departed - 5000 - 1);
    });
    expect(result.current).toBe(T0);
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current).toBe(T0 + departed - 5000);
  });

  it('목록이 늦게 채워져 시각이 오래된 채여도 타이머가 돌기 시작하면 바로 바로잡는다', () => {
    const { result, rerender } = renderHook(({ createdAts }) => useDeliveryNow(createdAts), {
      initialProps: { createdAts: [] as string[] },
    });
    act(() => {
      vi.setSystemTime(T0 + 12_000);
    });
    expect(result.current).toBe(T0);

    // 12초 전에 주문한(지금은 배송 중) 주문이 들어온다.
    rerender({ createdAts: [new Date(T0).toISOString()] });
    act(() => {
      vi.advanceTimersByTime(1);
    });

    // 지난 전환은 기다리지 않고 바로 현재 시각으로 바로잡고, 남은 전환(14초)을 기다린다.
    expect(result.current).toBe(T0 + 12_000);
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

  it('아주 먼 미래의 주문이 있어도 타이머가 즉시 반복되지 않는다(지연 상한 2^31-1ms)', () => {
    // 브라우저는 2^31ms(약 24.8일)를 넘는 지연을 즉시 실행해서, 상한이 없으면 갱신이 끝없이 반복된다.
    const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
    const MAX_TIMEOUT_MS = 2 ** 31 - 1;
    const farFuture = new Date(T0 + THIRTY_DAYS_MS).toISOString();
    const { result } = renderHook(() => useDeliveryNow([farFuture]));

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current).toBe(T0);
    expect(vi.getTimerCount()).toBe(1);

    // 상한만큼 기다리면 한 번 갱신하고 남은 시간을 다시 기다린다.
    act(() => {
      vi.advanceTimersByTime(MAX_TIMEOUT_MS - 1000);
    });
    expect(result.current).toBe(T0 + MAX_TIMEOUT_MS);
    expect(vi.getTimerCount()).toBe(1);
  });

  it('주문 목록이 바뀌면 현재 시각을 다시 읽는다(도착한 주문만 있어 타이머가 꺼진 채 오래 열려 있던 경우)', () => {
    const { result, rerender } = renderHook(({ createdAts }) => useDeliveryNow(createdAts), {
      initialProps: { createdAts: [createdSecondsAgo(3600)] },
    });
    expect(vi.getTimerCount()).toBe(0);
    expect(result.current).toBe(T0);

    // 30분이 지난 뒤 새로 불러온 주문(20초 전)은 이미 도착했다. 타이머를 기다리지 않고 목록이 바뀐 그 렌더에서 현재 시각이어야 한다.
    const later = T0 + 30 * 60_000;
    act(() => {
      vi.setSystemTime(later);
    });
    rerender({ createdAts: [new Date(later - 20_000).toISOString(), createdSecondsAgo(3600)] });

    expect(result.current).toBe(later);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('주문 목록이 같으면(같은 시각 값) 다시 읽지 않는다', () => {
    const createdAts = [createdSecondsAgo(3600)];
    const { result, rerender } = renderHook(({ list }) => useDeliveryNow(list), {
      initialProps: { list: createdAts },
    });
    act(() => {
      vi.setSystemTime(T0 + 60_000);
    });

    rerender({ list: [...createdAts] });

    expect(result.current).toBe(T0);
  });

  it('언마운트하면 타이머를 정리한다', () => {
    const { unmount } = renderHook(() => useDeliveryNow([createdSecondsAgo(0)]));
    expect(vi.getTimerCount()).toBe(1);

    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });
});
