import { describe, expect, it } from 'vitest';
import type { VirtualOrderItem } from '../../api/virtualOrders';
import {
  formatArrivalDate,
  formatOrderItemLine,
  formatOrderItemUnit,
  formatOrderTime,
} from './orderFormat';

const ITEM: VirtualOrderItem = {
  productId: 'p-1',
  productName: '콜라향 제로 탄산수',
  presentedPrice: 1500,
  quantity: 2,
  imageUrl: null,
  productStatus: 'listed',
  productType: 'existing',
  priceRating: null,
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

  it('ROC-296: 상품 줄의 "개당 가격 × 수량"은 주문 당시 제시 가격과 수량이다(시안 "1,500원 × 2개")', () => {
    expect(formatOrderItemUnit(ITEM)).toBe('1,500원 × 2개');
  });

  describe('ROC-296 도착 날짜(공통 ADR-071 결정 4: 주문 날짜로 고정, 시안 "2026.10.28 도착")', () => {
    it('주문 날짜(한국 시각)를 연도와 월.일로 나눈다(시각은 쓰지 않는다)', () => {
      expect(formatArrivalDate('2026-10-28T05:22:00.000Z')).toEqual({
        year: '2026.',
        rest: '10.28',
        dateTime: '2026-10-28',
      });
    });

    it('한국 시간 자정 직전 주문도 주문한 날 그대로다(14초를 더하지 않는다)', () => {
      // 한국 10.28 23:59:55 = 14:59:55Z
      expect(formatArrivalDate('2026-10-28T14:59:55.000Z')).toEqual({
        year: '2026.',
        rest: '10.28',
        dateTime: '2026-10-28',
      });
    });

    it('UTC 날짜와 한국 날짜가 다른 시각은 한국 날짜를 쓴다', () => {
      // 2026-12-31 16:05Z = 한국 2027-01-01 01:05
      expect(formatArrivalDate('2026-12-31T16:05:00.000Z')).toEqual({
        year: '2027.',
        rest: '01.01',
        dateTime: '2027-01-01',
      });
    });

    it('연말 자정 직전 주문(한국 12.31 23:59:55)은 연도가 넘어가지 않는다', () => {
      expect(formatArrivalDate('2026-12-31T14:59:55.000Z')).toEqual({
        year: '2026.',
        rest: '12.31',
        dateTime: '2026-12-31',
      });
    });

    it('주문 시각을 읽을 수 없으면 null이다', () => {
      expect(formatArrivalDate('not-a-date')).toBeNull();
    });
  });
});
