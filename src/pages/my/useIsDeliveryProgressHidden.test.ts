import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DeliveryStage } from './deliveryStatus';
import { ARRIVED_SCENE_HOLD_MS, useIsDeliveryProgressHidden } from './useIsDeliveryProgressHidden';

/*
 * 공통 ADR-071 결정 1·2(ROC-296, ADR-069 결정 5 대체):
 * - 처음 그릴 때 이미 도착한 주문은 장면이나 대기 없이 곧바로 배송 완료다.
 * - 화면을 연 채 도착 단계에 들어간 주문은 도착 장면을 약 2초 보여 준 뒤 배송 완료로 바꾼다.
 * - 다시 마운트하면 곧바로 배송 완료다(과정을 다시 재생하지 않는다).
 */
function renderHidden(initialStage: DeliveryStage) {
  return renderHook(({ stage }) => useIsDeliveryProgressHidden(stage), {
    initialProps: { stage: initialStage },
  });
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useIsDeliveryProgressHidden(ROC-296, ADR-071 결정 1·2)', () => {
  it('도착 장면을 보여 주는 시간은 2초다(상수 한 곳)', () => {
    expect(ARRIVED_SCENE_HOLD_MS).toBe(2000);
  });

  it.each(['ordered', 'packing', 'departed', 'shipping'] as const)(
    '처음 그릴 때 %s 단계면 배송 진행을 숨기지 않는다',
    (stage) => {
      expect(renderHidden(stage).result.current).toBe(false);
    },
  );

  it('처음 그릴 때 이미 도착한 주문은 기다림 없이 곧바로 숨긴다', () => {
    expect(renderHidden('arrived').result.current).toBe(true);
  });

  it('화면을 연 채 도착 단계에 들어가면 도착 장면을 2초 보여 준 뒤 숨긴다', () => {
    const { result, rerender } = renderHidden('shipping');

    rerender({ stage: 'arrived' });
    expect(result.current).toBe(false);

    act(() => {
      vi.advanceTimersByTime(ARRIVED_SCENE_HOLD_MS - 1);
    });
    expect(result.current).toBe(false);

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current).toBe(true);
  });

  it('한 번 숨기면 이후 렌더에서도 숨긴 채다', () => {
    const { result, rerender } = renderHidden('shipping');
    rerender({ stage: 'arrived' });
    act(() => {
      vi.advanceTimersByTime(ARRIVED_SCENE_HOLD_MS);
    });

    rerender({ stage: 'arrived' });

    expect(result.current).toBe(true);
  });

  it('도착 장면을 보던 카드를 다시 마운트하면(마이페이지에 다시 들어오면) 곧바로 숨긴다', () => {
    const first = renderHidden('shipping');
    first.rerender({ stage: 'arrived' });
    expect(first.result.current).toBe(false);
    first.unmount();

    // 다시 들어오면 카드가 새로 그려지고, 그때는 이미 도착 단계다.
    expect(renderHidden('arrived').result.current).toBe(true);
  });

  it('처음부터 숨긴 카드는 타이머를 걸지 않는다', () => {
    renderHidden('arrived');

    expect(vi.getTimerCount()).toBe(0);
  });

  it('도착 장면을 보는 동안 언마운트하면 타이머를 정리한다', () => {
    const { rerender, unmount } = renderHidden('shipping');
    rerender({ stage: 'arrived' });
    expect(vi.getTimerCount()).toBe(1);

    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });

  it('2초가 지나기 전에 도착 단계를 벗어나면(시각 보정) 타이머를 거두고 숨기지 않는다', () => {
    const { result, rerender } = renderHidden('shipping');
    rerender({ stage: 'arrived' });

    rerender({ stage: 'shipping' });
    act(() => {
      vi.advanceTimersByTime(ARRIVED_SCENE_HOLD_MS * 2);
    });

    expect(result.current).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });
});
