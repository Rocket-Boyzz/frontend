import { type ReactNode, useEffect, useState } from 'react';
import {
  canAnimate,
  EXIT_DURATION_MS,
  ExitPresenceContext,
  useIsExiting,
} from './exitPresenceContext';

type Phase = 'open' | 'closing' | 'closed';

export interface ExitPresenceProps {
  /** false가 되면 퇴장 애니메이션 시간만큼 마지막으로 그린 모습을 더 그린 뒤 뺀다. */
  show: boolean;
  /**
   * 보일 내용. 함수로 주면 퇴장 중인지(isExiting)를 인자로 받는다.
   * show가 false가 된 뒤의 값은 쓰지 않는다. 마지막으로 show였을 때의 내용을 그대로 그린다.
   */
  children: ReactNode | ((isExiting: boolean) => ReactNode);
  /** 퇴장을 기다리는 시간(ms). 기본은 퇴장 애니메이션 길이(EXIT_DURATION_MS). */
  durationMs?: number;
}

/**
 * 닫힐 때 바로 사라지지 않고 퇴장 애니메이션이 끝날 때까지 마운트를 유지한다(ROC-277).
 * 열고 닫는 것을 부모가 `{isOpen && <Modal />}`처럼 그리거나 빼서 정하는 요소를 그대로 둔 채 퇴장을 붙이려고 쓴다.
 * - 퇴장 중에는 안쪽에서 useIsExiting()이 true라서 퇴장 애니메이션 클래스를 붙일 수 있다.
 * - 동작 줄이기 설정이거나 matchMedia가 없으면(jsdom) 기다리지 않고 바로 뺀다.
 * - 두 겹으로 감싸도 된다. 안쪽 모달이 이미 ExitPresence를 쓰는데 `open`이 늘 true라서 조건부로 그리는 쪽이 바깥에서 한 번 더 감싸는 경우(주문 완료 모달처럼 `order`가 null이 되면 내용이 없어지는 것)다. 바깥이 퇴장 중이면 안쪽도 퇴장 중으로 알린다.
 * - 퇴장 중에 다시 열리면 안쪽 요소를 새로 만든다. 열고 닫을 때 안쪽 상태가 초기화된다는 기존 약속을 지키려는 것이다.
 */
export function ExitPresence({ show, children, durationMs = EXIT_DURATION_MS }: ExitPresenceProps) {
  // 바깥 ExitPresence가 퇴장 중이면 안쪽 show가 true여도 퇴장 중이다(ROC-277). 안에서 이미 감싼 모달을 쓰는 쪽이 한 번 더 감싸는 경우.
  const isParentExiting = useIsExiting();
  const [phase, setPhase] = useState<Phase>(show ? 'open' : 'closed');
  // 함수도 담을 수 있게 객체로 감싼다(useState는 함수를 초기화 함수로 읽는다).
  const [held, setHeld] = useState({ node: children });
  const [generation, setGeneration] = useState(0);

  // 렌더 중에 맞춘다(이전 렌더 값 저장 패턴). 효과에서 맞추면 닫힌 상태가 한 번 그려진다.
  if (show) {
    if (held.node !== children) setHeld({ node: children });
    if (phase !== 'open') {
      setPhase('open');
      if (phase === 'closing') setGeneration((current) => current + 1);
    }
  } else if (phase === 'open') {
    setPhase(canAnimate() ? 'closing' : 'closed');
  }

  useEffect(() => {
    if (phase !== 'closing') return;
    const timerId = window.setTimeout(() => setPhase('closed'), durationMs);
    return () => window.clearTimeout(timerId);
  }, [phase, durationMs]);

  if (!show && phase !== 'closing') return null;

  const isExiting = isParentExiting || !show;
  const node = show ? children : held.node;
  return (
    <ExitPresenceContext key={generation} value={isExiting}>
      {typeof node === 'function' ? node(isExiting) : node}
    </ExitPresenceContext>
  );
}
