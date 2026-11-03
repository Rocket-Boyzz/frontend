import stepCheckIcon from '../../assets/checkout/step-check.svg';
import { cx } from './classNames';

/** Figma Step(29:67) 상태 */
type StepState = 'done' | 'current' | 'todo';

const DOT_CLASS: Record<StepState, string> = {
  done: 'bg-ok-tint',
  current: 'bg-primary text-on-primary',
  todo: 'bg-sunk2 text-sub',
};

const LABEL_CLASS: Record<StepState, string> = {
  done: 'text-body-sm text-cap',
  current: 'text-body-sm-strong text-fg',
  todo: 'text-body-sm text-cap',
};

export interface StepListProps {
  /** 목록 이름(화면 읽기 프로그램용) */
  label: string;
  steps: readonly string[];
  /** 현재 단계(0부터). 앞 단계는 완료, 뒤 단계는 할 일로 보인다. */
  currentIndex: number;
  className?: string;
}

/**
 * 세로 단계 목록(Figma Step 29:67: 지름 26 점 + 13px 글자, 간격 8). 완료는 ok-tint 바탕에 체크,
 * 현재는 primary 바탕에 번호와 굵은 글자, 할 일은 sunken-2 바탕에 번호.
 */
export function StepList({ label, steps, currentIndex, className }: StepListProps) {
  return (
    <ol aria-label={label} className={cx('flex flex-col gap-2', className)}>
      {steps.map((step, index) => {
        const state: StepState =
          index < currentIndex ? 'done' : index === currentIndex ? 'current' : 'todo';
        return (
          <li
            // 단계 이름이 겹칠 수 있어 순서와 함께 쓴다(목록이 바뀌지 않는 표시용 단계).
            key={`${index}-${step}`}
            aria-current={state === 'current' ? 'step' : undefined}
            className="flex items-center gap-2"
          >
            <span
              aria-hidden="true"
              className={cx(
                'flex size-6.5 shrink-0 items-center justify-center rounded-full text-caption',
                DOT_CLASS[state],
              )}
            >
              {state === 'done' ? (
                <img src={stepCheckIcon} alt="" width={14} height={14} />
              ) : (
                index + 1
              )}
            </span>
            <span className={LABEL_CLASS[state]}>
              {step}
              {state === 'done' && <span className="sr-only"> (완료)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
