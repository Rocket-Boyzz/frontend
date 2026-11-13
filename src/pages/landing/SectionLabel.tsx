import type { ReactNode } from 'react';
import { cx } from '../../components/ui/classNames';

interface SectionLabelProps {
  children: ReactNode;
  /** dark=밝은 바탕 위(검정 선·글자), light=어두운 바탕 위(흰 선·글자). */
  tone?: 'dark' | 'light';
}

/** 구역 라벨. 짧은 선 + 글자(Figma label: 선 32×1.5·간격 12·Bold 14, 모바일 선 24·간격 10·Bold 12). */
export function SectionLabel({ children, tone = 'dark' }: SectionLabelProps) {
  const isLight = tone === 'light';
  return (
    <p
      className={cx(
        'flex items-center gap-2.5 text-label-md xl:gap-3 xl:text-label-lg',
        isLight ? 'text-on-ink' : 'text-fg',
      )}
    >
      <span
        aria-hidden="true"
        className={cx('h-[1.5px] w-6 shrink-0 xl:w-8', isLight ? 'bg-on-ink' : 'bg-fg')}
      />
      {children}
    </p>
  );
}
