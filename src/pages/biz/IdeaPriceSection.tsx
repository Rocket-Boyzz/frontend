import { useId } from 'react';
import { cx } from '../../components/ui/classNames';
import { StatTile } from './AnalysisBadges';
import { SectionHead } from './SectionHead';
import type { PriceView } from './ideaAnalysisView';

/*
 * SCR-018 카테고리 가격 참고(Figma 474:4515). 서버가 같은 세부 카테고리 기존 상품 가격으로 계산한 100g(ml)당 중앙값과 25~75% 범위다.
 * 참고용이고 최종 테스트 가격은 다음 단계에서 기업이 정한다(FR-007·BR-015, ADR 2026-11-03-price-stats-median-fields).
 * 표본이 부족하거나 값을 받지 못하면 수치를 만들지 않고 직접 정하라고 안내한다(Figma에 없는 상태).
 * 가격 줄 세 칸의 폭(Figma 474:4517: 238.95·424.8·398.25 + 간격 24×2 = 1110)은 1440 안쪽 폭과 같다. 그보다 좁은 1280(안쪽 950)에서는
 * 고정 폭이 카드 밖으로 나가 가로 스크롤이 생겼다(ROC-274). 가운데 값 칸은 그대로 두고 범위·타일 칸만 폭 비율대로 줄어든다(1440에서는 줄지 않는다).
 */

const NOTE =
  '우리 서비스에 진열된 같은 세부 카테고리 기존 상품의 가격입니다. 참고용이며, 테스트 가격은 다음 단계에서 기업이 정합니다.';

export function IdeaPriceSection({
  view,
  sectionNumber,
}: {
  view: PriceView;
  /** 섹션 머리의 동그라미 번호(ROC-320). 없으면 번호를 그리지 않는다. */
  sectionNumber?: number;
}) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3 rounded-md border border-line bg-surface p-5"
    >
      <SectionHead number={sectionNumber} titleId={headingId} title="카테고리 가격 참고" />

      {view.status === 'unavailable' ? (
        <p className="text-body-sm text-sub">{view.message}</p>
      ) : (
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:gap-6">
          <div className="flex flex-col gap-0.5 xl:w-59.5 xl:shrink-0">
            <p className="text-caption text-cap">{view.caption}</p>
            <p className={cx('text-kpi', view.status === 'ok' ? 'text-fg' : 'text-sub')}>
              {view.status === 'ok' ? view.median : '산출 불가'}
            </p>
          </div>

          {view.status === 'ok' ? (
            <div className="flex min-w-0 flex-col gap-1.5 xl:w-106 xl:shrink">
              <p className="text-caption text-cap">참고 범위 (25~75%)</p>
              <span
                aria-hidden="true"
                className="relative block h-3.5 w-full rounded-full bg-sunk2"
              >
                <span
                  className="absolute inset-y-0 block rounded-full bg-chart-range"
                  style={{ left: `${view.rangeLeft}%`, width: `${view.rangeWidth}%` }}
                />
                <span
                  className="absolute -top-0.75 block h-5 w-0.75 rounded-hair bg-chart-main-strong"
                  style={{ left: `${view.medianLeft}%` }}
                />
              </span>
              <p className="flex justify-between text-caption text-fg2">
                <span>{view.p25}</span>
                <span>{view.p75}</span>
              </p>
            </div>
          ) : (
            <p className="min-w-0 flex-1 text-body-sm text-sub">{view.message}</p>
          )}

          <div className="flex min-w-0 gap-1.5 xl:w-99.5 xl:shrink">
            {view.tiles.map((tile) => (
              <StatTile key={tile.label} label={tile.label} value={tile.value} isRoomy />
            ))}
          </div>
        </div>
      )}

      {/* 가격 통계를 받지 못했으면 "진열된 상품의 가격입니다" 설명이 맞지 않아 숨긴다(Figma에 없는 상태). */}
      {view.status !== 'unavailable' && <p className="text-caption text-cap">{NOTE}</p>}
    </section>
  );
}
