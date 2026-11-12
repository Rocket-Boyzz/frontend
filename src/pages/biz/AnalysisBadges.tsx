import { type ReactNode, useId } from 'react';
import { cx, FOCUS_RING } from '../../components/ui/classNames';
import { Icon } from '../../components/ui';
import type { DirectionBadgeView, SignalTone } from './ideaAnalysisView';

/*
 * SCR-018(1차 분석 결과)의 작은 표시 요소. Figma Components의 Basis Chip(467:171)·Tag Badge(467:173)·
 * Direction Badge(467:172)·Stat Tile(467:174)이다. 색만으로 뜻을 전하지 않도록 문구를 함께 보인다.
 */

const CHIP_TONE: Record<SignalTone, string> = {
  positive: 'bg-ok-tint text-ok',
  negative: 'bg-warn-tint text-warn-ink',
  neutral: 'bg-sunk text-sub',
};

/** 근거·표시 칩(12px 알약). positive 좋은 신호 · negative 유의할 신호 · neutral 참고. */
export function BasisChip({ tone, children }: { tone: SignalTone; children: ReactNode }) {
  return (
    <span
      className={cx(
        'inline-flex max-w-full rounded-pill px-2 py-0.5 text-caption break-words',
        CHIP_TONE[tone],
      )}
    >
      {children}
    </span>
  );
}

/**
 * 출처(근거 칩 목록). 칩마다 한 줄이고, 긴 문구는 칩 안에서 줄바꿈한다(Figma 칩 줄).
 * Figma에는 접는 동작이 없다(ROC-320). "출처 n개" 토글 버튼과 칩 영역을 이웃한 두 요소로 돌려주므로,
 * 쓰는 쪽 레이아웃(flex 열 · 카드 간 행을 맞추는 subgrid)에서 둘이 각각 한 칸이 된다.
 * 접힌 칩은 hidden으로 화면 읽기 프로그램에서도 숨기고, 토글 버튼이 aria-expanded·aria-controls로 알린다.
 */
export function BasisChipList({
  chips,
  isInline = false,
  isOpen,
  onToggle,
  label,
}: {
  chips: ReadonlyArray<{ id: string; text: string; tone: SignalTone }>;
  /** 칩을 한 줄에 이어 놓는다(해석 카드가 하나뿐일 때). */
  isInline?: boolean;
  isOpen: boolean;
  onToggle: () => void;
  label: string;
}) {
  const panelId = useId();
  if (chips.length === 0) return null;
  return (
    <>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={onToggle}
        className={cx(
          'inline-flex min-h-6 w-fit items-center gap-0.5 rounded-xs text-caption text-sub hover:text-fg',
          FOCUS_RING,
        )}
      >
        출처 {chips.length}개
        {/* 펼치면 거꾸로 선다. 동작 줄이기 설정이면 도는 움직임 없이 바로 바뀐다. */}
        <Icon
          name="chevDown"
          size={16}
          className={cx('motion-safe:transition-transform', isOpen && 'rotate-180')}
        />
      </button>
      <div id={panelId} hidden={!isOpen}>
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
      </div>
    </>
  );
}

export type TagBadgeKind = 'suggest' | 'virtual' | 'hypothesis' | 'weak';

const TAG_TONE: Record<TagBadgeKind, string> = {
  suggest: 'bg-illust-apricot text-fg',
  virtual: 'bg-ok-tint text-ok',
  hypothesis: 'bg-tint text-primary-ink',
  weak: 'bg-warn-tint text-warn-ink',
};

/** 항목 종류 태그(11px 굵게). */
export function TagBadge({ kind, children }: { kind: TagBadgeKind; children: ReactNode }) {
  return (
    <span
      className={cx(
        'inline-flex w-fit max-w-full rounded-xs px-1.5 py-0.5 text-badge',
        TAG_TONE[kind],
      )}
    >
      {children}
    </span>
  );
}

const DIRECTION_TONE: Record<DirectionBadgeView['direction'], string> = {
  up: 'bg-ok-tint text-ok',
  down: 'bg-warn-tint text-warn-ink',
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
        'inline-flex w-fit shrink-0 rounded-xs px-1.5 py-0.5 text-caption leading-[1.25] font-bold whitespace-nowrap',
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
