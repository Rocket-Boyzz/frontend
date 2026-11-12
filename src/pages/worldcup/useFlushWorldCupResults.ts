import { useEffect } from 'react';
import { flushWorldCupResultQueue } from '../../api/worldCupResultDelivery';

/**
 * 월드컵 화면에 들어올 때 임시 큐에 남은 우승 결과를 한 번 다시 보낸다(공통 ADR-070).
 * 외부 시스템(서버·localStorage)과 맞추는 일이라 효과로 한다. 실패해도 화면에는 아무 영향이 없다.
 */
export function useFlushWorldCupResults(): void {
  useEffect(() => {
    void flushWorldCupResultQueue();
  }, []);
}
