import type { ReactNode } from 'react';
import { cx } from '../../components/ui/classNames';

interface MarkedWordProps {
  children: ReactNode;
  /**
   * 형광펜 자리·크기(위치 클래스와 바탕색). 글자 상자 기준 absolute이고, 글자 뒤에 깔린다.
   * 글자 크기마다 Figma marker 값이 달라 쓰는 곳에서 정한다.
   */
  markerClassName: string;
  className?: string;
}

/**
 * 형광펜을 칠한 단어(Figma "marked word"). 글자 상자(relative)에 형광펜 상자를 글자 뒤로 깐다.
 * 형광펜은 꾸밈이라 화면 읽기 프로그램에서 숨기고, 단어 글자는 그대로 읽힌다.
 * 모션을 붙일 때 형광펜만 따로 움직일 수 있게 data-marker를 둔다(ROC-334).
 */
export function MarkedWord({ children, markerClassName, className }: MarkedWordProps) {
  return (
    <span className={cx('relative inline-block whitespace-nowrap', className)}>
      <span aria-hidden="true" data-marker="" className={cx('absolute', markerClassName)} />
      <span className="relative">{children}</span>
    </span>
  );
}
