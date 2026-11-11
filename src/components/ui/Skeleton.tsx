import { type ReactNode, useEffect, useRef } from 'react';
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

/**
 * 자리표시 묶음. 로딩 중임은 묶음의 aria-busy와 알림 영역(role="status")의 문구로 알리고, 자리표시는 화면에만 보인다.
 * 알림 영역은 먼저 빈 채로 그린 뒤 효과에서 문구를 넣는다. 문구와 함께 새로 생긴 알림 영역은 화면 읽기 프로그램이
 * 읽지 않는 일이 많아서, 영역이 먼저 있고 그 안의 문구가 바뀌는 모양으로 만든다(WCAG 4.1.3).
 * 알림 영역 자체에는 aria-busy를 두지 않는다(busy인 동안은 바뀐 문구를 읽지 않는다).
 */
export function SkeletonGroup({ label, children, className }: SkeletonGroupProps) {
  const statusRef = useRef<HTMLSpanElement>(null);
  // React가 자식으로 관리하지 않는 칸이라 DOM에 직접 쓴다. 상태로 넣으면 첫 그리기에 문구가 함께 들어간다.
  useEffect(() => {
    if (statusRef.current) statusRef.current.textContent = label;
  }, [label]);

  return (
    <div aria-busy="true" className={className}>
      <span ref={statusRef} role="status" className="sr-only" />
      {children}
    </div>
  );
}
