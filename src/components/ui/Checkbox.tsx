import { type InputHTMLAttributes, type ReactNode, useId } from 'react';
import { cx, FOCUS_RING } from './classNames';
import { Icon } from './Icon';
import { Notice } from './Notice';

export interface CheckboxProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'className' | 'children'
> {
  /** 체크 상자 오른쪽 문구. 접근 가능한 이름이 된다. */
  label: ReactNode;
  /**
   * 오류 문구. 값이 있으면 체크 상자 아래에 오류 Notice를 띄우고 aria-invalid·aria-describedby로 연결한다.
   * (Figma SCR-009 "동의 미체크 오류": 상자 모양은 그대로, 16px 아래에 Notice Type=Error)
   */
  errorMessage?: string;
  /** 바깥 여백·너비 같은 배치용 클래스. */
  className?: string;
}

/** Figma Checkbox(29:91). 브라우저 기본 체크 상자에 Figma 모양을 입혀 키보드(Space)·화면 읽기 동작을 그대로 쓴다. */
export function Checkbox({
  label,
  errorMessage,
  className,
  id,
  disabled,
  'aria-describedby': describedBy,
  ...inputProps
}: CheckboxProps) {
  const generatedId = useId();
  const inputId = id ?? `${generatedId}-checkbox`;
  const errorId = errorMessage ? `${inputId}-error` : undefined;
  const ariaDescribedBy = [errorId, describedBy].filter(Boolean).join(' ') || undefined;

  return (
    <div className={cx('flex flex-col gap-4', className)}>
      <label
        htmlFor={inputId}
        className={cx(
          'inline-flex w-fit items-start gap-2 text-body text-fg',
          disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer',
        )}
      >
        {/*
          Figma(SCR-009 199:2392)는 한 줄 문구에서 상자를 문구 높이의 가운데에 둔다.
          문구가 여러 줄이면 상자가 첫 줄 가운데에 오도록, 한 줄 높이(1lh) 칸 안에서 가운데 맞춘다.
        */}
        <span className="inline-flex h-lh shrink-0 items-center">
          <span className="relative inline-flex size-4.5">
            <input
              {...inputProps}
              id={inputId}
              type="checkbox"
              disabled={disabled}
              aria-invalid={errorMessage ? true : undefined}
              aria-describedby={ariaDescribedBy}
              className={cx(
                'peer size-4.5 cursor-pointer appearance-none rounded-xs border-emphasis border-line-control bg-surface',
                'disabled:cursor-not-allowed',
                'checked:border-0 checked:bg-primary',
                // hover 규칙: 미체크(흰 바탕) → bg/sunken, 체크(primary) → primary-hover.
                // 레이블에 마우스를 올려도 연결된 체크 상자가 :hover가 된다.
                'enabled:not-checked:hover:bg-sunk enabled:checked:hover:bg-primary-d',
                FOCUS_RING,
              )}
            />
            {/*
              체크 표시 14px을 18px 상자 가운데에 둔다. 보일지는 래퍼가 맡는다. Icon은 기본으로 inline-block이라
              Icon 자신에 hidden을 주면 Tailwind 클래스 순서에 따라 hidden을 이겨 체크하지 않아도 그려진다.
            */}
            <span className="pointer-events-none absolute top-0.5 left-0.5 hidden text-on-primary peer-checked:flex">
              <Icon name="check" size={14} />
            </span>
          </span>
        </span>
        <span>{label}</span>
      </label>
      {errorMessage && (
        <div id={errorId}>
          <Notice tone="error">{errorMessage}</Notice>
        </div>
      )}
    </div>
  );
}
