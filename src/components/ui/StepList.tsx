import type { ReactNode } from 'react';
import { cx } from './classNames';
import { Icon } from './Icon';

/** Figma Step(29:67) 상태 */
export type StepState = 'done' | 'current' | 'todo';

const DOT_CLASS: Record<StepState, string> = {
  done: 'bg-ok-tint text-ok',
  current: 'bg-primary text-on-primary',
  todo: 'bg-sunk2 text-sub',
};

const LABEL_CLASS: Record<StepState, string> = {
  done: 'text-body-sm text-cap',
  current: 'text-body-sm-strong text-fg',
  todo: 'text-body-sm text-cap',
};

/** 목록을 쌓는 방향. 세로가 기본이고, 가로는 상품 생성 도우미 머리처럼 단계를 한 줄에 놓을 때 쓴다. */
export type StepListDirection = 'vertical' | 'horizontal';

const DIRECTION_CLASS: Record<StepListDirection, string> = {
  vertical: 'flex-col',
  horizontal: 'flex-row',
};

export interface StepListProps {
  /** 목록 이름(화면 읽기 프로그램용) */
  label: string;
  steps: readonly string[];
  /** 현재 단계(0부터). 앞 단계는 완료, 뒤 단계는 할 일로 보인다. steps.length면 모두 완료다. */
  currentIndex: number;
  /** 쌓는 방향. 기본은 세로이고 단계 사이 간격은 방향과 관계없이 8이다. */
  direction?: StepListDirection;
  /** 목록(ol) 배치용 클래스. 방향 클래스(flex-col·flex-row)는 direction으로 정하므로 넘기지 않는다. */
  className?: string;
  /** 단계 항목(li)의 배치용 클래스. 가로 배치에서 너비를 나누거나 모바일에서 현재 단계만 보일 때 쓴다. */
  itemClassName?: (state: StepState) => string | undefined;
  /** 단계 글자(span)의 배치용 클래스. 가로 배치에서 줄바꿈을 막을 때 쓴다. */
  labelClassName?: string;
  /** 현재 단계 글자 앞에 붙는 말. 모바일에서 현재 단계만 보일 때의 "1/3 · " 같은 앞말에 쓴다. */
  renderCurrentPrefix?: (index: number) => ReactNode;
}

/**
 * 단계 목록(Figma Step 29:67: 지름 26 점 + 13px 글자, 간격 8). 완료는 ok-tint 바탕에 체크,
 * 현재는 primary 바탕에 번호와 굵은 글자, 할 일은 sunken-2 바탕에 번호.
 * 기본은 세로 목록이고, 결제 처리 중 모달(SCR-009)과 상품 생성 도우미 머리(SCR-017~021)도 이 모양을 그대로 쓴다.
 */
export function StepList({
  label,
  steps,
  currentIndex,
  direction = 'vertical',
  className,
  itemClassName,
  labelClassName,
  renderCurrentPrefix,
}: StepListProps) {
  return (
    <ol aria-label={label} className={cx('flex gap-2', DIRECTION_CLASS[direction], className)}>
      {steps.map((step, index) => {
        const state: StepState =
          index < currentIndex ? 'done' : index === currentIndex ? 'current' : 'todo';
        return (
          <li
            // 단계 이름이 겹칠 수 있어 순서와 함께 쓴다(목록이 바뀌지 않는 표시용 단계).
            key={`${index}-${step}`}
            aria-current={state === 'current' ? 'step' : undefined}
            className={cx('flex items-center gap-2', itemClassName?.(state))}
          >
            <span
              aria-hidden="true"
              className={cx(
                'flex size-6.5 shrink-0 items-center justify-center rounded-full text-caption',
                DOT_CLASS[state],
              )}
            >
              {state === 'done' ? <Icon name="check" size={14} /> : index + 1}
            </span>
            <span className={cx(LABEL_CLASS[state], labelClassName)}>
              {state === 'current' && renderCurrentPrefix?.(index)}
              {step}
              {state === 'done' && <span className="sr-only"> (완료)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
