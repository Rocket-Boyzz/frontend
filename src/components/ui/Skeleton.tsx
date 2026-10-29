import type { ReactNode } from 'react';
import { cx } from './classNames';

/** Figma Skeleton(198:107) 기본 크기: 240×16 */
const DEFAULT_SIZE_CLASS = 'h-4 w-60';

export interface SkeletonProps {
  /**
   * 크기·배치 클래스. 주면 기본 크기(240×16) 대신 이 값을 쓴다.
   * 글줄은 높이 12~16(h-3~h-4), 이미지·카드는 그 크기로 맞춘다(Figma 설명).
   */
  className?: string;
}

/**
 * 로딩 중 자리표시 막대. 그 자체는 화면 읽기 프로그램에 읽히지 않으므로,
 * 로딩 영역 전체를 SkeletonGroup으로 감싸 "불러오는 중" 안내를 함께 둔다.
 */
export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cx('rounded-sm bg-sunk2', className ?? DEFAULT_SIZE_CLASS)}
    />
  );
}

export interface SkeletonGroupProps {
  /** 화면 읽기 프로그램에 알릴 로딩 안내. 예: "상품 목록을 불러오는 중" */
  label: string;
  children: ReactNode;
  className?: string;
}

/** 자리표시 묶음. role="status"로 로딩 중임을 알리고, 자리표시는 화면에만 보인다. */
export function SkeletonGroup({ label, children, className }: SkeletonGroupProps) {
  return (
    <div role="status" aria-busy="true" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}
