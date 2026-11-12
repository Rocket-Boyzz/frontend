import { describe, expect, it } from 'vitest';
import type { VirtualOrderItem } from '../../api/virtualOrders';
import { formatOrderItemLine, formatOrderTime } from './orderFormat';

const ITEM: VirtualOrderItem = {
  productId: 'p-1',
  productName: '콜라향 제로 탄산수',
  presentedPrice: 1500,
  quantity: 2,
  imageUrl: null,
  productStatus: 'listed',
};

describe('주문 내역 표시 규칙(ROC-39)', () => {
  it('주문 시각은 UTC를 Asia/Seoul로 바꿔 연도와 나머지로 나눈다', () => {
    // 2026-10-28 05:22Z = 한국 14:22 (Figma 108:1264 "2026.10.28 14:22")
    expect(formatOrderTime('2026-10-28T05:22:00.000Z')).toEqual({
      year: '2026.',
      rest: '10.28 14:22',
    });
  });

  it('UTC 날짜 경계를 넘는 시각은 한국 날짜로 바꾼다', () => {
    // 2026-12-31 16:05Z = 한국 2027-01-01 01:05
    expect(formatOrderTime('2026-12-31T16:05:00Z')).toEqual({ year: '2027.', rest: '01.01 01:05' });
  });

  it('읽을 수 없는 시각은 원문을 그대로 보여 준다', () => {
    expect(formatOrderTime('not-a-date')).toEqual({ year: '', rest: 'not-a-date' });
  });

  it('품목 줄 금액은 소계(단가 × 수량)다 — Figma 3,000원 = 1,500원 × 2개', () => {
    expect(formatOrderItemLine(ITEM)).toBe('콜라향 제로 탄산수 × 2 · 3,000원');
  });
});
