import { useState } from 'react';
import type { DeliveryStage } from './deliveryStatus';

/**
 * 주문 카드에서 가상 배송 진행(장면·제목·설명·진행 막대)을 숨길지.
 * 근거: ROC-293 댓글 "범위 확정" 2번(2026-11-11 강태훈 결정) "이미 도착한 주문: 배송 진행(장면·진행 막대)을 보이지 않고 주문 내역만 보여 준다."
 * 해석(메인 에이전트, 확정 전): 카드가 처음 그려질 때 이미 도착 단계면 숨긴다.
 * 화면을 연 채로 도착 단계에 들어간 주문은 도착 장면을 보여 주고, 마이페이지에 다시 들어오면 숨긴다.
 * 해석이 바뀌면 이 함수만 고친다(예: 도착하면 언제나 숨김 → `return stage === 'arrived'`).
 * 처음 그릴 때의 단계는 카드(주문 id가 key)가 화면에 있는 동안 유지된다.
 */
export function useIsDeliveryProgressHidden(stage: DeliveryStage): boolean {
  const [stageAtFirstRender] = useState(stage);
  return stageAtFirstRender === 'arrived';
}
