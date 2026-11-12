import { type ReactNode, useId } from 'react';
import { cx } from '../../components/ui/classNames';
import { Button } from '../../components/ui';
import { type BasisExpansion, type BasisSection, basisKey } from './basisExpansion';
import { BasisChip, BasisChipList, TagBadge, type TagBadgeKind } from './AnalysisBadges';
import type { IdeaTrend, TrendActionKind } from './ideaAnalysisTypes';
import { basisChips } from './ideaAnalysisView';

/*
 * SCR-018 해석 영역: 종합 해석(Figma 472:4276) · 강점·약점·해 볼 것 3열(472:4334).
 * 문장은 서버가 정했다(AI 해석이거나 textSource가 template이면 서버 문장 틀). 화면은 문장을 고치거나 합치지 않고,
 * 근거 번호(basis)를 사실 목록(facts)의 칩으로 바꿔 문장 밑에 붙인다. 근거 없는 가설은 그렇다고 알린다.
 * 칩은 "출처 n개" 토글로 접어 두고(ROC-320, Figma에 없는 동작), 접힘 상태는 부모(IdeaResultPage)가 둔다(basisExpansion.ts).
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
export function OverallInterpretation({
  trend,
  expansion,
}: {
  trend: IdeaTrend;
  expansion: BasisExpansion;
}) {
  const headingId = useId();
  const { interpretation, facts } = trend;
  // 해석 카드가 하나뿐이면 카드가 넓어져 근거 칩을 한 줄에 이어 놓는다(Figma 486:4428).
  const isSingle = interpretation.insights.length === 1;

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-4 rounded-md border border-line bg-surface p-5"
    >
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-3">
          <h2 id={headingId} className="text-panel text-fg">
            종합 해석
          </h2>
          {expansion.hasToggles && (
            <Button size="sm" onClick={expansion.toggleAll}>
              {expansion.isAllOpen ? '출처 모두 접기' : '출처 모두 펼치기'}
            </Button>
          )}
        </div>
        <p className="text-h3 leading-[1.45] text-fg">{interpretation.verdict}</p>
      </div>

      {interpretation.insights.length > 0 && (
        // 넓은 화면에서는 카드를 가로로 놓고, 카드마다 세 행(제목·본문 / 출처 토글 / 출처 칩)을 subgrid로 맞춘다.
        // 본문 길이나 칩 개수가 달라도 출처 토글이 모든 카드에서 같은 높이에서 시작한다(ROC-320).
        <ul className="flex flex-col gap-3 xl:grid xl:auto-cols-[minmax(0,1fr)] xl:grid-flow-col xl:grid-rows-[auto_auto_auto] xl:gap-x-3 xl:gap-y-0">
          {interpretation.insights.map((insight) => {
            const key = basisKey('insight', insight.title);
            return (
              <li
                key={insight.title}
                className="flex min-w-0 flex-col gap-2 rounded-md bg-sunk p-4 xl:row-span-3 xl:grid xl:grid-rows-subgrid xl:gap-y-0 xl:[&>*+*]:mt-2"
              >
                <div className="flex flex-col gap-2">
                  <h3 className="text-body-strong text-fg">{insight.title}</h3>
                  <p className="text-body-sm leading-[1.65] text-fg2">{insight.body}</p>
                </div>
                <BasisChipList
                  chips={basisChips(insight.basis, facts)}
                  isInline={isSingle}
                  isOpen={expansion.isOpen(key)}
                  onToggle={() => expansion.toggle(key)}
                  label={`${insight.title} 근거`}
                />
              </li>
            );
          })}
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
      className="flex min-w-0 flex-col gap-3.5 rounded-md border border-line bg-surface p-5"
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
export function StrengthsWeaknessesActions({
  trend,
  expansion,
}: {
  trend: IdeaTrend;
  expansion: BasisExpansion;
}) {
  const { strengths, weaknesses, actions } = trend.interpretation;
  const { facts } = trend;
  const basisProps = (section: BasisSection, text: string, basis: readonly string[]) => {
    const key = basisKey(section, text);
    return {
      chips: basisChips(basis, facts),
      isOpen: expansion.isOpen(key),
      onToggle: () => expansion.toggle(key),
      label: '근거',
    };
  };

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
            <BasisChipList {...basisProps('strength', item.text, item.basis)} />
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
            <BasisChipList {...basisProps('weakness', item.text, item.basis)} />
          </Item>
        ))}
      </Column>

      <Column title="해 볼 것" count={actions.length} dot="ok" emptyText="제안할 것이 없습니다.">
        {actions.map((item) => (
          <Item key={item.text}>
            <TagBadge kind={ACTION_TAG_KIND[item.kind]}>{item.kind}</TagBadge>
            <p className={ITEM_TEXT}>{item.text}</p>
            <BasisChipList {...basisProps('action', item.text, item.basis)} />
            {item.kind === '가설 확인' && (
              <p className="text-caption text-cap">자료 근거 없이 세운 가설이에요.</p>
            )}
          </Item>
        ))}
      </Column>
    </div>
  );
}
