import { describe, expect, it } from 'vitest';
import {
  DELIVERY_STAGE_AFTER_MS,
  DELIVERY_STAGES,
  deliveredAtOf,
  deliveryStageOf,
  isDelivered,
} from './deliveryStatus';

const CREATED_AT = '2026-10-28T05:22:00.000Z';
const CREATED_MS = Date.parse(CREATED_AT);

/** 주문 시각에서 elapsedMs가 지난 시각. */
function nowAfter(elapsedMs: number): number {
  return CREATED_MS + elapsedMs;
}

const SECOND = 1000;

describe('가상 배송 단계(ROC-39, 공통 ADR-051: 주문 시각과 현재 시각의 차이로 계산)', () => {
  it('단계 전환 시각은 주문 후 3.5·7·10.5·14초다(ROC-293 사용자 결정, 단계당 3.5초)', () => {
    expect(DELIVERY_STAGE_AFTER_MS).toEqual({
      packing: 3.5 * SECOND,
      departed: 7 * SECOND,
      shipping: 10.5 * SECOND,
      arrived: 14 * SECOND,
    });
  });

  it('단계 이름과 설명은 ADR-051 결정 2의 문구다', () => {
    expect(DELIVERY_STAGES.map(({ stage, label, message }) => [stage, label, message])).toEqual([
      ['ordered', '주문 완료', '주문이 완료됐어요. 곧 상품을 담기 시작해요.'],
      ['packing', '상품 담는 중', '주문하신 상품을 담고 있어요.'],
      ['departed', '배송 출발', '상품을 싣고 배송이 출발했어요.'],
      ['shipping', '배송 중', '배송 기사님이 근처에 있어요. 곧 도착해요.'],
      ['arrived', '도착', '문 앞에 도착했어요. 실제로 나간 돈은 0원이에요.'],
    ]);
  });

  it.each([
    ['방금 주문', 0, 'ordered'],
    ['3.5초 되기 1ms 전', 3.5 * SECOND - 1, 'ordered'],
    ['정확히 3.5초', 3.5 * SECOND, 'packing'],
    ['7초 되기 1ms 전', 7 * SECOND - 1, 'packing'],
    ['정확히 7초', 7 * SECOND, 'departed'],
    ['10.5초 되기 1ms 전', 10.5 * SECOND - 1, 'departed'],
    ['정확히 10.5초', 10.5 * SECOND, 'shipping'],
    ['14초 되기 1ms 전', 14 * SECOND - 1, 'shipping'],
    ['정확히 14초', 14 * SECOND, 'arrived'],
    ['3일 뒤', 3 * 24 * 60 * 60 * SECOND, 'arrived'],
  ] as const)('%s이면 %s 단계다', (_name, elapsedMs, stage) => {
    expect(deliveryStageOf(CREATED_AT, nowAfter(elapsedMs))).toBe(stage);
  });

  it('주문 시각이 현재보다 미래이면(기기 시계 차이) 주문 완료로 본다', () => {
    expect(deliveryStageOf(CREATED_AT, nowAfter(-5 * SECOND))).toBe('ordered');
    expect(deliveryStageOf(CREATED_AT, nowAfter(-48 * 60 * 60 * SECOND))).toBe('ordered');
  });

  it('주문 시각을 읽을 수 없으면 주문 완료로 본다', () => {
    expect(deliveryStageOf('not-a-date', nowAfter(60 * SECOND))).toBe('ordered');
  });

  it('현재 시각은 Date로도 넘길 수 있다', () => {
    expect(deliveryStageOf(CREATED_AT, new Date(nowAfter(7 * SECOND)))).toBe('departed');
  });

  it('도착 여부(SCR-012 도착 상품 반응 질문이 재사용)는 14초부터 true다', () => {
    expect(isDelivered(CREATED_AT, nowAfter(14 * SECOND - 1))).toBe(false);
    expect(isDelivered(CREATED_AT, nowAfter(14 * SECOND))).toBe(true);
  });
});

describe('도착 날짜 계산(ROC-296, 공통 ADR-071 결정 4: 주문 시각 + 14초)', () => {
  it('도착 시각은 주문 시각에 도착 단계 시작 시간(14초)을 더한 값이다', () => {
    expect(deliveredAtOf(CREATED_AT)?.toISOString()).toBe('2026-10-28T05:22:14.000Z');
    expect(deliveredAtOf(CREATED_AT)?.getTime()).toBe(CREATED_MS + DELIVERY_STAGE_AFTER_MS.arrived);
  });

  it('자정 직전에 주문해도 14초를 더한 실제 시각을 돌려준다(날짜가 넘어갈 수 있다)', () => {
    // 한국 시간 23:59:50 = 14:59:50Z
    expect(deliveredAtOf('2026-10-28T14:59:50.000Z')?.toISOString()).toBe(
      '2026-10-28T15:00:04.000Z',
    );
  });

  it('주문 시각을 읽을 수 없으면 null이다', () => {
    expect(deliveredAtOf('not-a-date')).toBeNull();
  });
});
