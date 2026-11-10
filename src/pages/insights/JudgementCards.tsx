import { JudgementPill } from '../dashboard/DashboardSummary';
import type { ServerJudgement } from '../dashboard/dashboardTypes';

/**
 * 서버 판정 카드 줄(Figma 119:2356). 데스크톱은 한 줄에 같은 너비로(간격 12), 모바일은 핵심 지표 카드처럼 2열.
 * 카드: 흰 바탕·border/subtle·radius/md, 안쪽 16, 간격 6. 이름 Caption(text/sub) · 판정 Pill · 근거 Caption(text/caption).
 * 모바일 프레임이 없어 핵심 지표 카드(123:2363)의 2열 배치를 따랐다.
 */
export function JudgementCards({ judgements }: { judgements: readonly ServerJudgement[] }) {
  return (
    <ul aria-label="서버 판정" className="grid grid-cols-2 gap-2.5 xl:flex xl:gap-3">
      {judgements.map((item) => (
        <li
          key={item.key}
          className="flex min-w-0 flex-col gap-1.5 rounded-md border border-line3 bg-surface p-4 xl:flex-1"
        >
          <p className="text-caption text-sub">{item.label}</p>
          <div className="flex">
            <JudgementPill judgement={item.judgement} />
          </div>
          <p className="text-caption break-keep text-cap">{item.basis}</p>
        </li>
      ))}
    </ul>
  );
}
