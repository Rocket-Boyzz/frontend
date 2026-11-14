import { useEffect, useState } from 'react';
import { useMotionState } from './revealContext';

export interface TypedTextProps {
  text: string;
  /** Reveal이 play가 된 때부터 첫 글자를 치기 시작할 때까지의 지연(ms). */
  startMs: number;
  /** 글자 하나를 치는 시간(ms). */
  msPerChar: number;
}

/**
 * 글자를 하나씩 쳐 넣는 장식 글(ROC-335). 아직 치지 않은 글자도 보이지 않게 자리를 차지해서 줄바꿈·높이가 끝 모습과 같다.
 * 모션이 없으면(static) 처음부터 전체 글이고, 화면에 들어오기 전(armed)에는 비어 있다.
 * 장식 영역(aria-hidden) 안에서만 쓴다. 화면 읽기 프로그램은 이 글을 읽지 않는다.
 */
export function TypedText({ text, startMs, msPerChar }: TypedTextProps) {
  const state = useMotionState();
  const [typedLength, setTypedLength] = useState(0);

  useEffect(() => {
    if (state !== 'play') return;
    let baseTime: number | undefined;
    let frameId = 0;
    const tick = (now: number) => {
      baseTime ??= now;
      const length = Math.floor((now - baseTime - startMs) / msPerChar);
      const next = Math.min(text.length, Math.max(0, length));
      setTypedLength(next);
      if (next < text.length) frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [state, text, startMs, msPerChar]);

  const shownLength = state === 'static' ? text.length : typedLength;
  return (
    <span>
      {text.slice(0, shownLength)}
      <span className="invisible">{text.slice(shownLength)}</span>
    </span>
  );
}
