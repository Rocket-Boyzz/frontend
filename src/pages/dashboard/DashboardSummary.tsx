import { cx } from '../../components/ui/classNames';
import type { Judgement, JudgementTone } from './dashboardTypes';

/*
 * SCR-023 서버 판정 표시. 수요 검증 대시보드와 AI 인사이트 탭(Figma 119:2048·119:2356)이 같이 쓴다.
 */

const PILL_CLASS: Record<JudgementTone, string> = {
  positive: 'bg-ok-tint text-ok',
  neutral: 'bg-sunk2 text-fg2',
  caution: 'bg-warn-tint text-warn-ink',
  negative: 'bg-err text-on-err',
};

/** Figma Judgement Pill(114:114) */
export function JudgementPill({ judgement }: { judgement: Judgement }) {
  return (
    <span
      className={cx(
        'inline-flex items-center rounded-[4px] px-1.5 py-0.5 text-badge',
        PILL_CLASS[judgement.tone],
      )}
    >
      {judgement.label}
    </span>
  );
}
