import { Fragment, useLayoutEffect, useRef } from 'react';
import { cx } from '../../components/ui/classNames';
import { motion } from './motion';
import { splitTiming } from './splitTiming';

export interface LineRevealTextProps {
  text: string;
  /** 첫 줄이 시작하기까지의 지연(ms). */
  delay?: number;
  /** 아래쪽 시작 거리(px). */
  y: number;
}

/**
 * 글을 실제로 그려진 줄 단위로 차례로 떠오르게 한다(ROC-335, Figma 글자 모션 "줄").
 * 단어마다 inline-block 묶음(줄바꿈 위치는 원래와 같다)이고, 그려진 뒤 각 단어의 세로 위치로 몇째 줄인지 읽어
 * 같은 줄 단어끼리 같은 지연을 준다. 줄 수와 위치는 글 상자 크기가 바뀔 때마다 다시 읽는다(ResizeObserver는 inline 요소를 재지 못해 바깥 상자를 block으로 둔다).
 * 지연은 DOM 값(style)을 직접 바꾼다. 상태로 두면 효과에서 다시 그리게 되고, 재생 전에는 지연만 바뀌므로 화면은 달라지지 않는다.
 * 장식 영역(aria-hidden) 안에서만 쓴다. 측정할 수 없는 환경(jsdom)은 한 줄로 본다.
 */
export function LineRevealText({ text, delay = 0, y }: LineRevealTextProps) {
  const rootRef = useRef<HTMLSpanElement>(null);
  const words = text.split(' ').filter(Boolean);
  // 처음 그릴 때는 모두 한 줄로 가정한다. 아래 효과가 측정해 바로잡는다.
  const first = splitTiming('line', 1);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const arrange = () => {
      const spans = Array.from(root.children) as HTMLElement[];
      const lineTops = [...new Set(spans.map((span) => Math.round(span.offsetTop)))].sort(
        (a, b) => a - b,
      );
      const { groupMs, stepMs } = splitTiming('line', lineTops.length);
      for (const span of spans) {
        const lineIndex = lineTops.indexOf(Math.round(span.offsetTop));
        span.style.animationDelay = `${delay + lineIndex * stepMs}ms`;
        span.style.animationDuration = `${groupMs}ms`;
      }
    };
    arrange();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(arrange);
    observer.observe(root);
    return () => observer.disconnect();
  }, [delay, text]);

  return (
    <span ref={rootRef} className="block">
      {words.map((word, index) => {
        const { className, style } = motion('text', { delay, duration: first.groupMs, y });
        return (
          <Fragment key={`${index}-${word}`}>
            {index > 0 && ' '}
            <span className={cx('inline-block', className)} style={style}>
              {word}
            </span>
          </Fragment>
        );
      })}
    </span>
  );
}
