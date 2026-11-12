import type { ReactNode } from 'react';
import { cx } from '../../components/ui/classNames';

/*
 * SCR-018 섹션 머리(ROC-320). 사용자가 준 예시(idea-analysis-result-example-v8)의 .sec-head를 따른다.
 * 동그라미 번호(26px) + 제목, 같은 줄 오른쪽 끝에 버튼(action), 제목 아래에 설명(children)이다.
 * 번호는 장식이고(aria-hidden) 색은 예시가 아닌 저장소 토큰(StepList의 할 일 점과 같은 sunk2)을 쓴다.
 */

export function SectionHead({
  number,
  titleId,
  title,
  action,
  className,
  children,
}: {
  /** 섹션 번호. 없으면 번호 동그라미를 그리지 않는다. */
  number?: number;
  titleId: string;
  title: string;
  /** 제목과 같은 줄 오른쪽 끝에 놓는 버튼 */
  action?: ReactNode;
  /** 바깥 여백·안쪽 여백 같은 배치용 클래스 */
  className?: string;
  /** 제목 아래 설명이나 본문 */
  children?: ReactNode;
}) {
  const hasNumber = number !== undefined;
  return (
    <div className={cx('flex items-start gap-2.5', className)}>
      {hasNumber && (
        <span
          aria-hidden="true"
          className="grid size-6.5 shrink-0 place-items-center rounded-full bg-sunk2 text-body-sm-strong text-fg2"
        >
          {number}
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className={cx('flex flex-wrap items-center gap-2', hasNumber && 'min-h-6.5')}>
          <h2 id={titleId} className="text-base font-bold text-fg">
            {title}
          </h2>
          {action}
        </div>
        {children}
      </div>
    </div>
  );
}
