import type { ReactNode } from 'react';
import { cx } from '../../components/ui/classNames';

interface ScaledDecorProps {
  /**
   * 놓는 자리(absolute 위치)·줄이기 전 폭·배율(--s) 클래스. 예: "left-6 top-10 w-137.75 [--s:0.4755] xl:[--s:0.92]".
   * 안쪽 요소는 이 폭 기준의 실제 컴포넌트 크기로 그려진다.
   */
  className: string;
  children: ReactNode;
}

/**
 * 이용 방법 장면 안의 화면 조각(상품 카드·주문 카드·로그인 버튼)을 Figma가 줄여 놓은 크기로 보여 주는 장식 상자.
 * Figma 장면 그림은 실제 컴포넌트를 0.47~0.98배로 줄인 것이라, 컴포넌트를 원래 크기로 그린 뒤 왼쪽 위 기준으로 줄인다.
 * 배율은 CSS 변수 --s로 받아 너비마다 다르게 줄 수 있다. 눌러도 이동·동작하지 않고 키보드 포커스도 받지 않는다(inert).
 * 장면 옆 글자가 같은 내용을 알리므로 화면 읽기 프로그램에서는 숨긴다.
 */
export function ScaledDecor({ className, children }: ScaledDecorProps) {
  return (
    <div
      aria-hidden="true"
      inert
      className={cx('absolute origin-top-left scale-(--s) select-none', className)}
    >
      {children}
    </div>
  );
}
