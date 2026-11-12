import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { DeliveryStage } from './deliveryStatus';
import { useIsDeliveryProgressHidden } from './useIsDeliveryProgressHidden';

/*
 * ROC-293 댓글 "범위 확정" 2번: 이미 도착한 주문은 배송 진행을 보이지 않는다.
 * 해석: 카드가 처음 그려질 때 이미 도착 단계면 숨기고, 화면을 연 채로 도착 단계에 들어간 주문은 도착 장면을 보여 준다.
 */
function renderHidden(initialStage: DeliveryStage) {
  return renderHook(({ stage }) => useIsDeliveryProgressHidden(stage), {
    initialProps: { stage: initialStage },
  });
}

describe('useIsDeliveryProgressHidden(ROC-293)', () => {
  it.each(['ordered', 'packing', 'departed', 'shipping'] as const)(
    '처음 그릴 때 %s 단계면 숨기지 않는다',
    (stage) => {
      expect(renderHidden(stage).result.current).toBe(false);
    },
  );

  it('처음 그릴 때 이미 도착 단계면 숨긴다', () => {
    expect(renderHidden('arrived').result.current).toBe(true);
  });

  it('화면을 연 채로 도착 단계에 들어가도 숨기지 않고 도착 장면을 보여 준다', () => {
    const { result, rerender } = renderHidden('shipping');

    rerender({ stage: 'arrived' });

    expect(result.current).toBe(false);
  });

  it('도착 장면을 보던 카드를 다시 마운트하면(마이페이지에 다시 들어오면) 숨긴다', () => {
    const first = renderHidden('shipping');
    first.rerender({ stage: 'arrived' });
    expect(first.result.current).toBe(false);
    first.unmount();

    // 다시 들어오면 카드가 새로 그려지고, 그때는 이미 도착 단계다.
    expect(renderHidden('arrived').result.current).toBe(true);
  });

  it('처음부터 숨긴 카드는 단계가 바뀌어도 그대로 숨긴 채다', () => {
    const { result, rerender } = renderHidden('arrived');

    rerender({ stage: 'arrived' });

    expect(result.current).toBe(true);
  });
});
