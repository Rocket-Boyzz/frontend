import { describe, expect, it } from 'vitest';
import {
  DELIVERED_AFTER_MS,
  deliveryStatusOf,
  isDelivered,
  SHIPPING_AFTER_MS,
} from './deliveryStatus';

const CREATED_AT = '2026-10-28T05:22:00.000Z';
const CREATED_MS = Date.parse(CREATED_AT);

/** 주문 시각에서 elapsedMs가 지난 시각. */
function nowAfter(elapsedMs: number): number {
  return CREATED_MS + elapsedMs;
}

describe('가상 배송 상태(ROC-39 사용자 결정: 주문 시각과 현재 시각의 차이로 계산)', () => {
  it('기준 시간은 1시간과 24시간이다', () => {
    expect(SHIPPING_AFTER_MS).toBe(60 * 60 * 1000);
    expect(DELIVERED_AFTER_MS).toBe(24 * 60 * 60 * 1000);
  });

  it.each([
    ['방금 주문', 0, 'paid'],
    ['1시간 되기 1ms 전', SHIPPING_AFTER_MS - 1, 'paid'],
    ['정확히 1시간', SHIPPING_AFTER_MS, 'shipping'],
    ['24시간 되기 1ms 전', DELIVERED_AFTER_MS - 1, 'shipping'],
    ['정확히 24시간', DELIVERED_AFTER_MS, 'delivered'],
    ['3일 뒤', 3 * DELIVERED_AFTER_MS, 'delivered'],
  ] as const)('%s이면 %s 단계다', (_name, elapsedMs, status) => {
    expect(deliveryStatusOf(CREATED_AT, nowAfter(elapsedMs))).toBe(status);
  });

  it('주문 시각이 현재보다 미래이면(기기 시계 차이) 결제 완료로 본다', () => {
    expect(deliveryStatusOf(CREATED_AT, nowAfter(-5 * 60 * 1000))).toBe('paid');
    expect(deliveryStatusOf(CREATED_AT, nowAfter(-48 * 60 * 60 * 1000))).toBe('paid');
  });

  it('주문 시각을 읽을 수 없으면 결제 완료로 본다', () => {
    expect(deliveryStatusOf('not-a-date', nowAfter(DELIVERED_AFTER_MS))).toBe('paid');
  });

  it('현재 시각은 Date로도 넘길 수 있다', () => {
    expect(deliveryStatusOf(CREATED_AT, new Date(nowAfter(SHIPPING_AFTER_MS)))).toBe('shipping');
  });

  it('도착 여부(SCR-012 도착 상품 반응 질문이 재사용)는 24시간부터 true다', () => {
    expect(isDelivered(CREATED_AT, nowAfter(DELIVERED_AFTER_MS - 1))).toBe(false);
    expect(isDelivered(CREATED_AT, nowAfter(DELIVERED_AFTER_MS))).toBe(true);
  });
});
