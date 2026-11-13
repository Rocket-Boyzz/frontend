import { cx, FOCUS_RING } from './classNames';

/**
 * 수량 범위. 상한은 가상 주문 API(POST /virtual-orders)가 받는 1~99에 맞춘다(2026-10-30 사용자 결정, ROC-37).
 * Figma Qty Stepper(93:189) 설명도 1~99로 고쳤다. 결정: docs/adr/2026-10-30-quantity-limit-99.md
 * 9였을 때는 상품 상세에서 같은 상품을 여러 번 담으면 장바구니 수량이 화면에서 고를 수 있는 범위를 넘었다.
 */
export const QTY_STEPPER_MIN = 1;
export const QTY_STEPPER_MAX = 99;

export interface QtyStepperProps {
  value: number;
  onChange: (nextValue: number) => void;
  /** 화면 읽기 프로그램이 읽는 묶음 이름. 예: "수량" */
  label?: string;
  /**
   * 줄이기 버튼 이름. 기본은 "{label} 줄이기".
   * 장바구니처럼 수량 1에서 줄이면 항목이 빠지는 곳은 그 동작을 이름으로 알린다(예: "감자칩 장바구니에서 빼기").
   */
  decreaseLabel?: string;
  min?: number;
  max?: number;
  disabled?: boolean;
  className?: string;
}

// hover 규칙 2(흰 바탕 조작 요소 → bg/sunken). 범위 끝에 닿은 버튼은 비활성이라 hover를 걸지 않는다.
// 비활성은 disabled가 아니라 aria-disabled다: 누르다가 끝에 닿아도 포커스가 body로 빠지지 않는다(WCAG 2.4.3).
const STEP_BUTTON_CLASS = cx(
  'flex size-9 items-center justify-center rounded-sm text-body-lg text-fg2',
  'not-aria-disabled:hover:bg-sunk aria-disabled:cursor-not-allowed aria-disabled:opacity-50',
  FOCUS_RING,
);

/**
 * 수량 선택(Figma Qty Stepper 93:189): − 36 · 값 40 · + 36, border/default 테두리, radius/sm.
 * 범위 끝에서는 해당 버튼을 aria-disabled로 둔다(포커스는 남고 누르면 아무 일도 없다). 0으로 줄여 항목을 지우는 장바구니 동작은 쓰는 쪽에서 min을 0으로 준다.
 */
export function QtyStepper({
  value,
  onChange,
  label = '수량',
  decreaseLabel = `${label} 줄이기`,
  min = QTY_STEPPER_MIN,
  max = QTY_STEPPER_MAX,
  disabled = false,
  className,
}: QtyStepperProps) {
  const isDecreaseBlocked = disabled || value <= min;
  const isIncreaseBlocked = disabled || value >= max;

  return (
    <div
      role="group"
      aria-label={label}
      className={cx(
        'inline-flex shrink-0 items-center rounded-sm border border-line-control bg-surface',
        className,
      )}
    >
      <button
        type="button"
        aria-label={decreaseLabel}
        aria-disabled={isDecreaseBlocked}
        onClick={() => {
          if (!isDecreaseBlocked) onChange(value - 1);
        }}
        className={STEP_BUTTON_CLASS}
      >
        −
      </button>
      <output
        aria-live="polite"
        className="flex h-9 w-10 items-center justify-center text-body-strong text-fg"
      >
        {value}
      </output>
      <button
        type="button"
        aria-label={`${label} 늘리기`}
        aria-disabled={isIncreaseBlocked}
        onClick={() => {
          if (!isIncreaseBlocked) onChange(value + 1);
        }}
        className={STEP_BUTTON_CLASS}
      >
        +
      </button>
    </div>
  );
}
