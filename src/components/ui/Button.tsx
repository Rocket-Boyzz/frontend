import type { ButtonHTMLAttributes } from 'react';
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
  // aria-disabled는 포커스를 남긴 채 누를 수 없음을 알린다. 모양(50% 투명)과 함께 누름도 막는다.
  const isAriaDisabled =
    buttonProps['aria-disabled'] === true || buttonProps['aria-disabled'] === 'true';
  return (
    <button
      type={type}
      className={buttonClassName({ variant, size, className })}
      onClick={isAriaDisabled ? undefined : onClick}
      {...buttonProps}
    />
  );
}
