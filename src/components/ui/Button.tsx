import type { ButtonHTMLAttributes, MouseEvent } from 'react';
import { buttonClassName, type ButtonSize, type ButtonVariant } from './buttonStyles';

export type { ButtonSize, ButtonVariant } from './buttonStyles';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

/**
 * 공통 버튼. 기본 type은 "button"이라 폼 안에서 의도치 않게 제출하지 않는다.
 * className은 바깥 여백·너비 같은 배치용으로만 쓴다(색·크기는 variant·size로 정한다).
 * 페이지 이동은 이 버튼 대신 링크에 buttonClassName을 붙여 같은 모양으로 만든다.
 */
export function Button({
  variant = 'default',
  size = 'lg',
  type = 'button',
  className,
  onClick,
  ...buttonProps
}: ButtonProps) {
  // aria-disabled는 포커스를 남긴 채 누를 수 없음을 알린다(disabled는 포커스를 body로 잃게 한다, WCAG 2.4.3).
  // 처리 중 제출 버튼처럼 눌러도 아무 일이 없어야 하는 곳에 disabled 대신 쓴다. 모양(50% 투명)은 같다.
  const isAriaDisabled =
    buttonProps['aria-disabled'] === true || buttonProps['aria-disabled'] === 'true';

  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    if (isAriaDisabled) {
      // type="submit"이면 클릭만 막아서는 폼이 제출된다. Enter로 하는 암묵적 제출도 이 클릭을 거친다.
      event.preventDefault();
      return;
    }
    onClick?.(event);
  }

  return (
    <button
      type={type}
      className={buttonClassName({ variant, size, className })}
      onClick={handleClick}
      {...buttonProps}
    />
  );
}
