import type { ReactNode } from 'react';
import { cx } from './classNames';

/**
 * Figma Badge(29:41) 변형 중 주문 배송 상태(ROC-39)가 쓰는 색 구성.
 * - point: "승인 대기"와 같은 색(주황 바탕, text/on-point). 테두리가 없어 높이가 18px이다(Figma 441:2986).
 * - info: "정보"와 같은 색(바탕 없음, action/primary 테두리·글자). Figma 441:2984.
 * - success: "가상 주문 완료"와 같은 색(ok-tint 바탕, action/primary 테두리, status/ok 글자). Figma 441:2988.
 * 테두리가 있는 변형은 1px씩 더해 20px이다. 이 높이 차이도 Figma 그대로다.
 */
export type BadgeTone = 'point' | 'info' | 'success';

const TONE_CLASS: Record<BadgeTone, string> = {
  point: 'bg-point text-on-point',
  info: 'border border-primary text-primary',
  success: 'border border-primary bg-ok-tint text-ok',
};

export interface BadgeProps {
  tone: BadgeTone;
  children: ReactNode;
  className?: string;
}

/** 상태 배지(Label/Badge 11px Bold, radius/xs, 안쪽 6·2). 상태 이름은 children으로 넘긴다. */
export function Badge({ tone, children, className }: BadgeProps) {
  return (
    <span
      className={cx(
        'inline-flex shrink-0 rounded-xs px-1.5 py-0.5 text-badge whitespace-nowrap',
        TONE_CLASS[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
