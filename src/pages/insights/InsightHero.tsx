import { useId } from 'react';
import type { ProductMetrics } from '../dashboard/dashboardTypes';
import { EmphasizedText, ITEM_FALLBACK_MESSAGE } from './EmphasizedText';
import { heroStats, splitConclusion } from './insightReportData';

/**
 * 한 줄 결론 카드(ROC-229, Figma 507:4863 · 모바일 512:4945). 리포트가 완료됐을 때만 판정 카드 위에 둔다.
 * 결론은 최대 2문장(2026-11-05 회의)이라 첫 문장을 제목, 나머지를 설명으로 보인다. 문장은 응답 그대로이고 강조 표기 **…**만 굵게 보인다(ROC-219).
 * 결론을 읽을 수 없으면(undefined) 그 자리만 대체 문구로 두고 핵심 수치는 그대로 보인다.
 * 데스크톱은 결론(왼쪽)과 핵심 수치 3개(오른쪽), 모바일은 위아래로 쌓고 수치는 줄을 바꿔 감싼다.
 */
export function InsightHero({
  conclusion,
  metrics,
}: {
  conclusion: string | undefined;
  metrics: ProductMetrics;
}) {
  const labelId = useId();
  const { title, description } = conclusion ? splitConclusion(conclusion) : {};
  const stats = heroStats(metrics);

  return (
    <section
      aria-labelledby={labelId}
      className="flex flex-col gap-3.5 rounded-md border border-line3 bg-surface p-4 xl:flex-row xl:items-center xl:gap-8 xl:p-6"
    >
      <div className="flex min-w-0 flex-col gap-2 xl:flex-1">
        <h3 id={labelId} className="text-badge text-primary">
          한 줄 결론
        </h3>
        {title ? (
          <p className="text-h3 break-keep text-fg">
            <EmphasizedText text={title} />
          </p>
        ) : (
          <p className="text-body break-keep text-sub">{ITEM_FALLBACK_MESSAGE}</p>
        )}
        {description && (
          <p className="text-body break-keep text-sub">
            <EmphasizedText text={description} />
          </p>
        )}
      </div>
      {stats.length > 0 && (
        <ul
          aria-label="핵심 수치"
          className="flex flex-wrap gap-x-5 gap-y-3 xl:shrink-0 xl:flex-nowrap xl:gap-7"
        >
          {stats.map((stat) => (
            <li key={stat.key} className="flex flex-col gap-0.5 whitespace-nowrap">
              <span className="text-caption text-sub">{stat.label}</span>
              <span className="text-kpi text-fg">{stat.value}</span>
              <span className="text-caption text-cap">{stat.description}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
