import { cx } from '../../components/ui/classNames';
import type { Judgement, JudgementTone, SummarySegment } from './dashboardTypes';

/*
 * SCR-023 한 줄 요약과 서버 판정 표시. 수요 검증 대시보드와 AI 인사이트 탭(Figma 119:2048·119:2356)이 같이 쓴다.
 */

/** 한 줄 요약(Figma 116:2004). 서버/AI 결론 자리라 받은 문장을 그대로 보이고 강조 조각만 굵게 한다. */
export function Takeaway({ segments }: { segments: readonly SummarySegment[] }) {
  return (
    <p className="text-body-sm break-keep text-fg xl:text-body-lg">
      {segments.map((segment, index) =>
        segment.emphasis ? (
          <strong key={index} className="text-body-sm-strong xl:text-body-strong">
            {segment.text}
          </strong>
        ) : (
          segment.text
        ),
      )}
    </p>
  );
}

const PILL_CLASS: Record<JudgementTone, string> = {
  positive: 'bg-ok-tint text-ok',
  neutral: 'bg-sunk2 text-fg2',
  caution: 'bg-tint text-point-ink',
  negative: 'bg-err text-on-ink',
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
