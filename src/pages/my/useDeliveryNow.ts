import { useEffect, useState } from 'react';
import { isDelivered } from './deliveryStatus';

const TICK_MS = 1000;

/**
 * 가상 배송 단계를 계산할 현재 시각(ms). 공통 ADR-051 결정 3:
 * 도착하지 않은 주문이 하나라도 있는 동안 1초마다 갱신하고, 모두 도착하면(또는 주문이 없으면) 타이머를 멈춘다.
 * fixedNow를 넘기면(화면 상태 미리보기·테스트) 그 값을 돌려주고 타이머를 돌리지 않는다.
 * 언마운트하면 타이머를 정리한다. 갱신은 단계 계산용이라 화면 읽기 프로그램에 알리지 않는다.
 */
export function useDeliveryNow(createdAts: readonly string[], fixedNow?: number | Date): number {
  const [now, setNow] = useState(() => Date.now());
  const isFixed = fixedNow !== undefined;
  // 목록이 늦게 채워져 시각이 오래된 채로 판단해도, 타이머가 돌기 시작하면 1초 안에 바로잡힌다.
  const hasPendingOrder = !isFixed && createdAts.some((createdAt) => !isDelivered(createdAt, now));

  useEffect(() => {
    if (!hasPendingOrder) return;
    const timerId = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timerId);
  }, [hasPendingOrder]);

  return isFixed ? new Date(fixedNow).getTime() : now;
}
