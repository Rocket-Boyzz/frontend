import { cx } from '../ui/classNames';

/** 심사 상태. 운영자 목록(SCR-025)·상세(SCR-026)가 함께 쓴다. */
export type ReviewBadgeStatus = 'pending' | 'approved' | 'rejected';

/*
 * Figma Badge(29:41) 변형. 승인 대기=Point, 반려=status/err, 진열 중=status/ok-tint.
 * 승인한 요청은 바로 장보기에 진열되므로 '진열 중' 변형을 쓴다(승인 확인 모달 143:380 문구와 같음).
 * '수정 요청' 변형은 진열 중 수정·재심사(BR-018, MVP 제외)용이라 쓰지 않는다.
 */
const BADGE: Record<ReviewBadgeStatus, { label: string; className: string }> = {
  pending: { label: '승인 대기', className: 'bg-point text-on-point' },
  approved: { label: '진열 중', className: 'bg-ok-tint text-ok' },
  rejected: { label: '반려', className: 'bg-err text-on-err' },
};

interface ReviewStatusBadgeProps {
  status: ReviewBadgeStatus;
  className?: string;
}

export function ReviewStatusBadge({ status, className }: ReviewStatusBadgeProps) {
  const badge = BADGE[status];
  return (
    <span
      className={cx(
        'inline-flex shrink-0 rounded-xs px-1.5 py-0.5 text-badge whitespace-nowrap',
        badge.className,
        className,
      )}
    >
      {badge.label}
    </span>
  );
}
