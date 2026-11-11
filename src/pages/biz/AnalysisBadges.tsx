import type { ReactNode } from 'react';
import { cx } from '../../components/ui/classNames';
import type { DirectionBadgeView, SignalTone } from './ideaAnalysisView';

/*
 * SCR-018(1차 분석 결과)의 작은 표시 요소. Figma Components의 Basis Chip(467:171)·Tag Badge(467:173)·
 * Direction Badge(467:172)·Stat Tile(467:174)이다. 색만으로 뜻을 전하지 않도록 문구를 함께 보인다.
 */

const CHIP_TONE: Record<SignalTone, string> = {
  positive: 'bg-tint text-primary-d',
  negative: 'border border-point bg-surface px-1.75 py-px text-point-ink',
  neutral: 'bg-sunk text-sub',
};

/** 근거·표시 칩(12px 알약). positive 좋은 신호 · negative 유의할 신호 · neutral 참고. */
export function BasisChip({ tone, children }: { tone: SignalTone; children: ReactNode }) {
  return (
    <span
      className={cx(
        'inline-flex max-w-full rounded-pill text-caption break-words',
        // Figma는 테두리를 안쪽에 그려 테두리가 있어도 칩 크기가 같다(좌우 8·위아래 2).
        tone === 'negative' ? undefined : 'px-2 py-0.5',
        CHIP_TONE[tone],
      )}
    >
      {children}
    </span>
  );
}

/** 칩 목록. 칩마다 한 줄이고, 긴 문구는 칩 안에서 줄바꿈한다(Figma 칩 줄). */
export function BasisChipList({
  chips,
  isInline = false,
  label,
}: {
  chips: ReadonlyArray<{ id: string; text: string; tone: SignalTone }>;
  /** 칩을 한 줄에 이어 놓는다(해석 카드가 하나뿐일 때). */
  isInline?: boolean;
  label: string;
}) {
  if (chips.length === 0) return null;
  return (
    <ul
      aria-label={label}
      className={cx('flex gap-1', isInline ? 'flex-row flex-wrap' : 'flex-col items-start')}
    >
      {chips.map((chip) => (
        <li key={chip.id} className="max-w-full">
          <BasisChip tone={chip.tone}>{chip.text}</BasisChip>
        </li>
      ))}
    </ul>
  );
}

export type TagBadgeKind = 'suggest' | 'virtual' | 'hypothesis' | 'weak';

const TAG_TONE: Record<TagBadgeKind, string> = {
  suggest: 'bg-illust-apricot text-fg',
  virtual: 'bg-ok-tint text-ok',
  hypothesis: 'bg-tint text-primary-ink',
  weak: 'border border-point bg-surface px-1.25 py-px text-point-ink',
};

/** 항목 종류 태그(11px 굵게). */
export function TagBadge({ kind, children }: { kind: TagBadgeKind; children: ReactNode }) {
  return (
    <span
      className={cx(
        'inline-flex w-fit max-w-full rounded-xs text-badge',
        kind === 'weak' ? undefined : 'px-1.5 py-0.5',
        TAG_TONE[kind],
      )}
    >
      {children}
    </span>
  );
}

const DIRECTION_TONE: Record<DirectionBadgeView['direction'], string> = {
  up: 'bg-tint text-primary-d',
  down: 'border border-point bg-surface px-1.25 py-px text-point-ink',
  flat: 'bg-sunk text-fg2',
  undetermined: 'bg-sunk text-sub',
};

/** 최근 4주 변화 방향 배지(12px 굵게). */
export function DirectionBadge({
  view,
}: {
  view: DirectionBadgeView | { status: 'no_data' | 'failed'; label: string };
}) {
  const tone = 'direction' in view ? DIRECTION_TONE[view.direction] : 'bg-sunk text-sub';
  return (
    <span
      className={cx(
        'inline-flex w-fit shrink-0 rounded-xs text-caption leading-[1.25] font-bold whitespace-nowrap',
        'direction' in view && view.direction === 'down' ? undefined : 'px-1.5 py-0.5',
        tone,
      )}
    >
      {view.label}
    </span>
  );
}

/** 값 하나를 보여 주는 작은 타일(제목 11px, 값 굵게). */
export function StatTile({
  label,
  value,
  isRoomy = false,
}: {
  label: string;
  value: string;
  /** 가격 참고 타일(Roomy). 아니면 네이버 카드 타일(Compact). */
  isRoomy?: boolean;
}) {
  return (
    <div
      className={cx(
        'flex min-w-0 flex-1 flex-col rounded-sm bg-sunk',
        isRoomy ? 'px-2.5 py-2' : 'px-2 py-1.5',
      )}
    >
      <span className="text-micro text-sub">{label}</span>
      <span className={cx('text-fg', isRoomy ? 'text-body-strong' : 'text-body-sm-strong')}>
        {value}
      </span>
    </div>
  );
}
