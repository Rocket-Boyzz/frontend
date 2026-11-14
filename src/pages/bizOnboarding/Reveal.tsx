import { createElement, type ReactNode } from 'react';
import { cx } from '../../components/ui/classNames';
import { RevealContext } from './revealContext';
import { useRevealOnce } from './useRevealOnce';

export interface RevealProps {
  as?: 'section' | 'div' | 'li';
  id?: string;
  className?: string;
  'aria-labelledby'?: string;
  children: ReactNode;
}

/**
 * 화면에 들어올 때 안쪽 모션을 한 번 재생하는 구역(ROC-335).
 * 안쪽 요소는 motion.ts의 클래스로 모션을 걸고, 이 요소의 data-motion(armed·play)으로 시작 모습 유지와 재생이 갈린다.
 * 이 요소 자신에는 모션을 걸 수 없다(안쪽 요소만 대상이다).
 */
export function Reveal({ as = 'div', className, children, ...rest }: RevealProps) {
  const { ref, state } = useRevealOnce<HTMLElement>();
  return (
    <RevealContext value={state}>
      {createElement(
        as,
        {
          ref,
          className: cx('group/mo', className),
          'data-motion': state === 'static' ? undefined : state,
          ...rest,
        },
        children,
      )}
    </RevealContext>
  );
}
