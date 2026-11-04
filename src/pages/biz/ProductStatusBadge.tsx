import { cx } from '../../components/ui/classNames';
import type { CompanyProductStatus, ProductDraftStatus } from './companyProductTypes';

/*
 * Figma Badge(29:41) 변형. 요청 상태와 진열 상태를 따로 보인다(결정 D5).
 * 요청 전=Sunken·text/sub, 승인 대기=Point, 승인=Ink, 반려=status/err, 진열 중=ok-tint·status/ok, 진열 전=Sunken·text/caption.
 * 진열 중단은 Figma에 변형이 없어 진열 전과 같은 모양으로 뒀다.
 */
const REQUEST_BADGE: Record<ProductDraftStatus, { label: string; className: string }> = {
  draft: { label: '요청 전', className: 'bg-sunk2 text-sub' },
  pending: { label: '승인 대기', className: 'bg-point text-on-point' },
  rejected: { label: '반려', className: 'bg-err text-on-err' },
  approved: { label: '승인', className: 'bg-ink text-on-ink' },
};

/** null은 진열 전(승인되지 않음). */
const DISPLAY_BADGE: Record<CompanyProductStatus | 'before', { label: string; className: string }> =
  {
    before: { label: '진열 전', className: 'bg-sunk2 text-cap' },
    listed: { label: '진열 중', className: 'bg-ok-tint text-ok' },
    hidden: { label: '진열 중단', className: 'bg-sunk2 text-cap' },
  };

const BADGE_CLASS =
  'inline-flex shrink-0 self-start rounded-xs px-1.5 py-0.5 text-badge whitespace-nowrap';

export function RequestStatusBadge({ status }: { status: ProductDraftStatus }) {
  const badge = REQUEST_BADGE[status];
  return <span className={cx(BADGE_CLASS, badge.className)}>{badge.label}</span>;
}

/** 승인된 등록 건은 진열 중·진열 중단, 그 밖은 진열 전이다. 승인됐지만 진열 상태를 모르면(null) 그리지 않는다. */
export function DisplayStatusBadge({
  status,
  display,
}: {
  status: ProductDraftStatus;
  display: CompanyProductStatus | null;
}) {
  if (status === 'approved' && display === null) return null;
  const badge = DISPLAY_BADGE[display ?? 'before'];
  return <span className={cx(BADGE_CLASS, badge.className)}>{badge.label}</span>;
}
