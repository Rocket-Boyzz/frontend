import { useEffect, useState } from 'react';
import { DELIVERY_STAGE_AFTER_MS } from './deliveryStatus';

const STAGE_STARTS_MS = Object.values(DELIVERY_STAGE_AFTER_MS);

/**
 * 주문 목록 중 아직 오지 않은 가장 이른 단계 전환 시각(ms). 모든 주문이 도착했거나(또는 목록이 비었거나) 시각을 읽을 수 없으면 null이다.
 * 마지막 전환(도착)이 지난 주문은 더 올 전환이 없어 빠진다.
 */
function nextTransitionAt(createdAts: readonly string[], now: number): number | null {
  let earliest: number | null = null;
  for (const createdAt of createdAts) {
    const createdMs = Date.parse(createdAt);
    if (Number.isNaN(createdMs)) continue;
    for (const start of STAGE_STARTS_MS) {
      const at = createdMs + start;
      if (at > now && (earliest === null || at < earliest)) earliest = at;
    }
  }
  return earliest;
}

/**
 * 가상 배송 단계를 계산할 현재 시각(ms). 공통 ADR-051 결정 3:
 * 도착하지 않은 주문이 하나라도 있는 동안 갱신하고, 모두 도착하면(또는 주문이 없으면) 타이머를 멈춘다.
 * 갱신은 1초 주기가 아니라 다음 단계 전환 시각에 맞춘다(ROC-293). 전환 시각이 3.5초 간격이라 1초 주기면 전환이 최대 1초 늦게 보이고,
 * 전환 사이에는 단계가 바뀌지 않아 목록을 다시 그릴 이유도 없다(지도 트럭은 장면 안에서 따로 움직인다).
 * 타이머가 전환 시각보다 조금 일찍 깨어나도(시계 차이) 시각이 바뀌어 효과가 다시 돌므로 남은 시간만큼 한 번 더 기다린다.
 * 목록이 늦게 채워져 시각이 오래된 채로 판단해도, 이미 지난 전환은 기다림 없이(0ms) 바로 바로잡는다.
 * fixedNow를 넘기면(화면 상태 미리보기·테스트) 그 값을 돌려주고 타이머를 돌리지 않는다.
 * 언마운트하면 타이머를 정리한다. 갱신은 단계 계산용이라 화면 읽기 프로그램에 알리지 않는다.
 */
export function useDeliveryNow(createdAts: readonly string[], fixedNow?: number | Date): number {
  const [now, setNow] = useState(() => Date.now());
  const isFixed = fixedNow !== undefined;
  const nextAt = isFixed ? null : nextTransitionAt(createdAts, now);

  useEffect(() => {
    if (nextAt === null) return;
    const timerId = setTimeout(() => setNow(Date.now()), Math.max(0, nextAt - Date.now()));
    return () => clearTimeout(timerId);
    // now가 바뀔 때마다 다시 건다: 깨어났는데 전환 시각 전이면 nextAt이 그대로라 now가 없으면 효과가 멈춘다.
  }, [nextAt, now]);

  return isFixed ? new Date(fixedNow).getTime() : now;
}
