import { useEffect, useState } from 'react';
import type { DeliveryStage } from './deliveryStatus';

/**
 * 화면을 연 채 도착 단계에 들어간 주문이 도착 장면을 보여 주는 시간(ms). 공통 ADR-071 결정 1("약 2초").
 * 장면의 들어오는 효과가 끝나고 잠깐 머무는 시간이라 바뀔 수 있으니 이 상수 한 곳에서만 고친다.
 */
export const ARRIVED_SCENE_HOLD_MS = 2000;

/**
 * 주문 카드에서 배송 진행 영역(장면·단계 제목·설명·진행 막대)을 치우고 배송 완료 모습으로 보일지. 공통 ADR-071 결정 1·2(ROC-296, ADR-069 결정 5 대체).
 * - 처음 그릴 때 이미 도착한 주문(마이페이지에 들어왔을 때 이미 도착, 다시 들어온 경우 포함)은 장면이나 대기 없이 곧바로 치운다.
 * - 화면을 연 채 도착 단계에 들어간 주문은 도착 장면을 ARRIVED_SCENE_HOLD_MS 동안 보여 준 뒤 치운다.
 * 한 번 치우면 그대로 둔다. 도착 단계를 2초 안에 벗어나면(주문 목록을 다시 불러와 시각이 보정된 경우) 타이머를 거둔다.
 * 타이머는 언마운트하면 정리한다. 카드(주문 id가 key)가 화면에 있는 동안 상태가 유지된다.
 */
export function useIsDeliveryProgressHidden(stage: DeliveryStage): boolean {
  const [isHidden, setIsHidden] = useState(stage === 'arrived');
  const isArrived = stage === 'arrived';

  useEffect(() => {
    if (!isArrived || isHidden) return;
    const timerId = setTimeout(() => setIsHidden(true), ARRIVED_SCENE_HOLD_MS);
    return () => clearTimeout(timerId);
  }, [isArrived, isHidden]);

  return isHidden;
}
