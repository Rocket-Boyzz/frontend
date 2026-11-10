import spinnerIcon from './icons/spinner.svg';
import { cx } from './classNames';

/** Figma Spinner(642:137): 인사이트 생성 중 28px, Agent Row 진행 중 14px. */
export type SpinnerSize = 28 | 14;

export interface SpinnerProps {
  /** 그리는 크기(px). 기본 28. */
  size?: SpinnerSize;
  /** 바깥 여백 같은 배치용 클래스. */
  className?: string;
}

/**
 * 진행 중 회전 표시(Figma Spinner 642:137). 움직임 줄이기 설정이면 멈춘다.
 * 장식이라 화면 읽기 프로그램에서 숨긴다. 진행 상태는 옆의 글자나 role="status" 영역으로 알린다.
 */
export function Spinner({ size = 28, className }: SpinnerProps) {
  return (
    <img
      src={spinnerIcon}
      alt=""
      width={size}
      height={size}
      className={cx('shrink-0 animate-spin motion-reduce:animate-none', className)}
    />
  );
}
