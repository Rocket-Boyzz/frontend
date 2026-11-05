import { type ReactNode, useId } from 'react';
import { cx } from '../../components/ui/classNames';
import { BasisChip, BasisChipList, TagBadge, type TagBadgeKind } from './AnalysisBadges';
import type { IdeaTrend, TrendActionKind } from './ideaAnalysisTypes';
import { basisChips } from './ideaAnalysisView';

/*
 * SCR-018 해석 영역: 종합 해석(Figma 472:4276) · 강점·약점·해 볼 것 3열(472:4334).
 * 문장은 서버가 정했다(AI 해석이거나 textSource가 template이면 서버 문장 틀). 화면은 문장을 고치거나 합치지 않고,
 * 근거 번호(basis)를 사실 목록(facts)의 칩으로 바꿔 문장 밑에 붙인다. 근거 없는 가설은 그렇다고 알린다.
 */

/** 해 볼 것 종류에 대응하는 태그. */
const ACTION_TAG_KIND: Record<TrendActionKind, TagBadgeKind> = {
  제안: 'suggest',
  '가상 쇼핑몰 확인': 'virtual',
  '가설 확인': 'hypothesis',
};

const LEGEND = [
  { tone: 'positive', label: '좋은 신호' },
  { tone: 'negative', label: '유의할 신호' },
  { tone: 'neutral', label: '참고' },
] as const;

/** 종합 해석: 한 줄 판단과 요소별 해석 카드(1~3개), 근거 칩 범례. */
export function OverallInterpretation({ trend }: { trend: IdeaTrend }) {
  const headingId = useId();
  const { interpretation, facts } = trend;
  // 해석 카드가 하나뿐이면 카드가 넓어져 근거 칩을 한 줄에 이어 놓는다(Figma 486:4428).
  const isSingle = interpretation.insights.length === 1;

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-4 rounded-md border border-line3 bg-surface p-5"
    >
      <div className="flex flex-col gap-1.5">
        <h2 id={headingId} className="text-panel text-fg">
          종합 해석
        </h2>
        <p className="text-h3 leading-[1.45] text-fg">{interpretation.verdict}</p>
      </div>

      {interpretation.insights.length > 0 && (
        <ul className="flex flex-col gap-3 xl:flex-row">
          {interpretation.insights.map((insight) => (
            <li key={insight.title} className="flex min-w-0 flex-1 flex-col rounded-md bg-sunk p-4">
              <div className="flex flex-col gap-2">
                <h3 className="text-body-strong text-fg">{insight.title}</h3>
                <p className="text-body-sm leading-[1.65] text-fg2">{insight.body}</p>
              </div>
              <div className="mt-auto pt-2">
                <BasisChipList
                  chips={basisChips(insight.basis, facts)}
                  isInline={isSingle}
                  label={`${insight.title} 근거`}
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-caption text-cap">근거 표시</span>
        {LEGEND.map((item) => (
          <BasisChip key={item.tone} tone={item.tone}>
            {item.label}
          </BasisChip>
        ))}
      </div>
    </section>
  );
}

const DOT_TONE = { primary: 'bg-primary', point: 'bg-point', ok: 'bg-ok' } as const;

function Column({
  title,
  count,
  dot,
  emptyText,
  children,
}: {
  title: string;
  count: number;
  dot: keyof typeof DOT_TONE;
  emptyText: string;
  children: ReactNode;
}) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className="flex min-w-0 flex-col gap-3.5 rounded-md border border-line3 bg-surface p-5"
    >
      <div className="flex items-center gap-2">
        <span aria-hidden="true" className={cx('size-2 shrink-0 rounded-full', DOT_TONE[dot])} />
        <h2 id={headingId} className="text-panel text-fg">
          {title} {count}
        </h2>
      </div>
      {count === 0 ? (
        <p className="rounded-md bg-sunk px-3.5 py-2.5 text-body-sm text-sub">{emptyText}</p>
      ) : (
        <ul className="flex flex-col gap-3.5">{children}</ul>
      )}
    </section>
  );
}

function Item({ children }: { children: ReactNode }) {
  return <li className="flex flex-col gap-2 border-t border-line3 pt-3.5">{children}</li>;
}

const ITEM_TEXT = 'text-body leading-[1.6] text-fg';

/** 강점·약점·해 볼 것 3열. 열마다 높이가 달라도 늘리지 않는다(Figma). */
export function StrengthsWeaknessesActions({ trend }: { trend: IdeaTrend }) {
  const { strengths, weaknesses, actions } = trend.interpretation;
  const { facts } = trend;

  return (
    <div className="flex flex-col gap-3.5 xl:grid xl:grid-cols-3 xl:items-start xl:gap-3">
      <Column
        title="강점"
        count={strengths.length}
        dot="primary"
        emptyText="자료로 말할 수 있는 강점이 없습니다."
      >
        {strengths.map((item) => (
          <Item key={item.text}>
            <p className={ITEM_TEXT}>{item.text}</p>
            <BasisChipList chips={basisChips(item.basis, facts)} label="근거" />
          </Item>
        ))}
      </Column>

      <Column
        title="약점"
        count={weaknesses.length}
        dot="point"
        emptyText="자료에서 짚은 약점이 없습니다."
      >
        {weaknesses.map((item) => (
          <Item key={item.text}>
            <TagBadge kind="weak">{item.label}</TagBadge>
            <p className={ITEM_TEXT}>{item.text}</p>
            <BasisChipList chips={basisChips(item.basis, facts)} label="근거" />
          </Item>
        ))}
      </Column>

      <Column title="해 볼 것" count={actions.length} dot="ok" emptyText="제안할 것이 없습니다.">
        {actions.map((item) => (
          <Item key={item.text}>
            <TagBadge kind={ACTION_TAG_KIND[item.kind]}>{item.kind}</TagBadge>
            <p className={ITEM_TEXT}>{item.text}</p>
            <BasisChipList chips={basisChips(item.basis, facts)} label="근거" />
            {item.kind === '가설 확인' && (
              <p className="text-caption text-cap">자료 근거 없이 세운 가설이에요.</p>
            )}
          </Item>
        ))}
      </Column>
    </div>
  );
}
