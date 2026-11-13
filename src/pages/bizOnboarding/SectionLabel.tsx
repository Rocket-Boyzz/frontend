import type { ReactNode } from 'react';
import { cx } from '../../components/ui/classNames';

/**
 * 구역 이름표: 짧은 선 + 글자(Figma label). 선은 글자색을 따른다.
 * size="md"는 구역(비교·진행·리포트·질문) 이름표(데스크톱 14·모바일 12), "sm"은 첫 화면 이름표(데스크톱 13·모바일 12)다.
 */
export function SectionLabel({
  children,
  size = 'md',
  className,
}: {
  children: ReactNode;
  size?: 'sm' | 'md';
  className?: string;
}) {
  return (
    <p
      className={cx(
        // 모바일 Figma 이름표는 줄 높이가 12px 글자의 "normal"(14px)이라 leading-3.5로 맞춘다. 데스크톱은 1.5배다.
        'flex items-center gap-2.5 text-caption leading-3.5 font-bold xl:gap-3 xl:leading-normal',
        size === 'md' ? 'xl:text-body-strong' : 'xl:text-body-sm-strong',
        className,
      )}
    >
      <span aria-hidden="true" className="w-6 border-t-emphasis border-current xl:w-8" />
      {children}
    </p>
  );
}
