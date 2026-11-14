import { createContext, useContext } from 'react';

/**
 * 구역 모션의 단계(ROC-335).
 * - static: 모션이 없다. 동작 줄이기 설정이거나 IntersectionObserver·matchMedia가 없는 환경(jsdom)이다. 처음부터 끝 모습이다.
 * - armed: 모션을 쓸 수 있지만 아직 화면에 들어오지 않았다. 모션이 있는 요소는 시작 모습으로 멈춰 있다.
 * - play: 화면에 들어와 재생 중이거나 재생을 마쳤다. 한 번 play가 되면 다시 armed로 돌아가지 않는다.
 */
export type MotionState = 'static' | 'armed' | 'play';

export const RevealContext = createContext<MotionState>('static');

/** 가장 가까운 Reveal의 모션 단계. 밖에서 쓰면 static이다. */
export function useMotionState(): MotionState {
  return useContext(RevealContext);
}
