import { describe, expect, it } from 'vitest';
import {
  DELIVERY_STAGE_AFTER_MS,
  DELIVERY_STAGES,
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
  it('단계 전환 시각은 주문 후 6·14·24·38초다', () => {
    expect(DELIVERY_STAGE_AFTER_MS).toEqual({
      packing: 6 * SECOND,
      departed: 14 * SECOND,
      shipping: 24 * SECOND,
      arrived: 38 * SECOND,
    });
  });

  it('단계 이름과 설명은 ADR-051 결정 2의 문구다', () => {
    expect(DELIVERY_STAGES.map(({ stage, label, message }) => [stage, label, message])).toEqual([
      ['ordered', '주문 완료', '주문이 완료됐어요. 오늘 밤 담아 내일 아침에 만나요.'],
      ['packing', '상품 담는 중', '주문하신 상품을 담고 있어요.'],
      ['departed', '새벽 배송 출발', '새벽 배송이 출발했어요. 내일 아침 7시 전에 도착해요.'],
      ['shipping', '배송 중', '배송 기사님이 근처에 있어요. 곧 도착해요.'],
      ['arrived', '도착', '문 앞에 도착했어요. 실제로 나간 돈은 0원이에요.'],
    ]);
  });

  it.each([
    ['방금 주문', 0, 'ordered'],
    ['6초 되기 1ms 전', 6 * SECOND - 1, 'ordered'],
    ['정확히 6초', 6 * SECOND, 'packing'],
    ['14초 되기 1ms 전', 14 * SECOND - 1, 'packing'],
    ['정확히 14초', 14 * SECOND, 'departed'],
    ['24초 되기 1ms 전', 24 * SECOND - 1, 'departed'],
    ['정확히 24초', 24 * SECOND, 'shipping'],
    ['38초 되기 1ms 전', 38 * SECOND - 1, 'shipping'],
    ['정확히 38초', 38 * SECOND, 'arrived'],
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
    expect(deliveryStageOf(CREATED_AT, new Date(nowAfter(14 * SECOND)))).toBe('departed');
  });

  it('도착 여부(SCR-012 도착 상품 반응 질문이 재사용)는 38초부터 true다', () => {
    expect(isDelivered(CREATED_AT, nowAfter(38 * SECOND - 1))).toBe(false);
    expect(isDelivered(CREATED_AT, nowAfter(38 * SECOND))).toBe(true);
  });
});
