import { type ReactNode, useId, useState } from 'react';
import { cx, FOCUS_RING } from '../../components/ui/classNames';
import { BasisSlide, BasisToggleButton } from './BasisReveal';
import { BasisChip, BasisChipList, TagBadge, type TagBadgeKind } from './AnalysisBadges';
import { SectionHead } from './SectionHead';
import type { IdeaTrend, TrendActionKind } from './ideaAnalysisTypes';
import { basisChips } from './ideaAnalysisView';
import { useIsOverflowing } from './useIsOverflowing';

/*
 * SCR-018 해석 영역: 종합 해석(Figma 472:4276) · 강점·약점·해 볼 것 3열(472:4334).
 * 문장은 서버가 정했다(AI 해석이거나 textSource가 template이면 서버 문장 틀). 화면은 문장을 고치거나 합치지 않고,
 * 근거 번호(basis)를 사실 목록(facts)의 칩으로 바꿔 문장 밑에 붙인다. 근거 없는 가설은 그렇다고 알린다.
 * 머리(번호·제목·근거 버튼)와 근거 슬라이드는 Figma에 없는 변경(ROC-320)으로, 사용자가 준 예시 v8을 따른다.
 * 근거는 처음에 접혀 있고, 섹션마다 버튼 하나로 그 섹션의 근거를 함께 펴고 접는다. 상태는 섹션 컴포넌트가 가진다.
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

const HYPOTHESIS_NOTE = '자료 근거 없이 세운 가설이에요.';

/** 근거 칩 범례. 종합 해석에만 두고(페이지에서 한 번만 보인다), 근거를 펼쳤을 때만 보이도록 슬라이드 안에 둔다. */
function BasisLegend() {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-caption text-cap">근거 표시</span>
      {LEGEND.map((item) => (
        <BasisChip key={item.tone} tone={item.tone}>
          {item.label}
        </BasisChip>
      ))}
    </div>
  );
}

/** 종합 해석: 한 줄 판단과 요소별 해석 카드(1~3개), 근거 칩 범례. */
export function OverallInterpretation({ trend }: { trend: IdeaTrend }) {
  const baseId = useId();
  const headingId = `${baseId}-title`;
  const legendId = `${baseId}-legend`;
  const [isOpen, setIsOpen] = useState(false);
  const { interpretation, facts } = trend;
  const cards = interpretation.insights.map((insight, index) => ({
    insight,
    chips: basisChips(insight.basis, facts),
    slideId: `${baseId}-card-${index}`,
  }));
  // 펼칠 근거가 하나도 없으면 버튼도 범례도 보이지 않는다(열어 봐야 아무것도 나오지 않는다).
  const slideIds = cards.filter((card) => card.chips.length > 0).map((card) => card.slideId);
  const hasBasis = slideIds.length > 0;

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col rounded-md border border-line bg-surface p-5"
    >
      <SectionHead
        number={1}
        titleId={headingId}
        title="종합 해석"
        action={
          hasBasis && (
            <BasisToggleButton
              isOpen={isOpen}
              controls={[legendId, ...slideIds].join(' ')}
              onToggle={() => setIsOpen((previous) => !previous)}
            />
          )
        }
      >
        <p className="text-h3 leading-[1.45] text-fg">{interpretation.verdict}</p>
      </SectionHead>

      {cards.length > 0 && (
        // 넓은 화면에서는 카드를 가로로 놓고, 카드마다 두 행(제목·본문 / 근거 칩)을 subgrid로 맞춘다.
        // 본문 길이나 칩 줄 수가 달라도 근거가 모든 카드에서 같은 높이에서 시작한다(ROC-320).
        <ul className="mt-3.5 flex flex-col gap-3 xl:grid xl:auto-cols-[minmax(0,1fr)] xl:grid-flow-col xl:grid-rows-[auto_auto] xl:gap-x-3 xl:gap-y-0">
          {cards.map(({ insight, chips, slideId }) => (
            <li
              key={insight.title}
              className="grid min-w-0 grid-rows-[auto_auto] rounded-md bg-sunk p-4 xl:row-span-2 xl:grid-rows-subgrid"
            >
              <div className="flex flex-col gap-2">
                <h3 className="text-body-strong text-fg">{insight.title}</h3>
                <p className="text-body-sm leading-[1.65] text-fg2">{insight.body}</p>
              </div>
              {chips.length > 0 && (
                <BasisSlide id={slideId} isOpen={isOpen} spaceClassName="mt-2">
                  <BasisChipList chips={chips} label={`${insight.title} 근거`} />
                </BasisSlide>
              )}
            </li>
          ))}
        </ul>
      )}

      {hasBasis && (
        <BasisSlide id={legendId} isOpen={isOpen} spaceClassName="mt-3.5">
          <BasisLegend />
        </BasisSlide>
      )}
    </section>
  );
}

const DOT_TONE = { primary: 'bg-primary', point: 'bg-point', ok: 'bg-ok' } as const;

/** 해 볼 것 칸의 스크롤 영역 최소 높이(예시 v8, 260px)·좁은 화면 최대 높이(440px)는 클래스에 직접 적었다. */
function Column({
  title,
  count,
  dot,
  emptyText,
  isScrollable = false,
  children,
}: {
  title: string;
  count: number;
  dot: keyof typeof DOT_TONE;
  emptyText: string;
  /** 칸 높이를 넘으면 칸 안에서 스크롤한다(해 볼 것). */
  isScrollable?: boolean;
  children: ReactNode;
}) {
  const headingId = useId();
  const { setElement, isOverflowing } = useIsOverflowing<HTMLDivElement>(isScrollable);
  const list = <ul className="flex flex-col gap-3.5">{children}</ul>;
  return (
    <section
      aria-labelledby={headingId}
      className="flex min-w-0 flex-col gap-3 rounded-md border border-line bg-surface p-5"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span aria-hidden="true" className={cx('size-2 shrink-0 rounded-full', DOT_TONE[dot])} />
        <h3 id={headingId} className="text-panel text-fg">
          {title} <span className="font-normal text-cap">{count}</span>
        </h3>
        {isOverflowing && <span className="ml-auto text-micro text-cap">스크롤해서 더 보기 ↓</span>}
      </div>
      {count === 0 ? (
        <p className="rounded-md bg-sunk px-3.5 py-2.5 text-body-sm text-sub">{emptyText}</p>
      ) : isScrollable ? (
        // 넓은 화면: 칸 높이는 강점·약점 중 긴 쪽이 정하고(영역은 absolute라 높이를 늘리지 않는다, 최소 260px) 넘치면 안에서 스크롤한다.
        // 좁은 화면: 칸이 내용만큼 늘고 영역은 최대 440px까지만 자란 뒤 스크롤한다.
        <div className="xl:relative xl:min-h-65 xl:flex-1">
          <div
            ref={setElement}
            role="group"
            aria-label={`${title} 목록`}
            // 스크롤할 때만 키보드로 닿게 한다(스크롤할 것이 없는 영역은 탭 순서를 늘리지 않는다).
            tabIndex={isOverflowing ? 0 : undefined}
            className={cx(
              'scroll-edge-shadow overflow-y-auto overscroll-contain pr-1.5 max-xl:max-h-110 xl:absolute xl:inset-0',
              'rounded-xs focus-visible:outline-offset-2',
              FOCUS_RING,
            )}
          >
            {list}
          </div>
        </div>
      ) : (
        list
      )}
    </section>
  );
}

const ITEM_TEXT = 'text-body leading-[1.6] text-fg';

interface EntryBasis {
  chips: ReturnType<typeof basisChips>;
  slideId: string;
  /** 근거 칩도 가설 안내도 없으면 펼칠 것이 없다. */
  hasSlide: boolean;
  hasNote: boolean;
}

function entryBasis(
  slideId: string,
  basis: readonly string[],
  facts: IdeaTrend['facts'],
  isHypothesis: boolean,
): EntryBasis {
  const chips = basisChips(basis, facts);
  // 근거 칩이 없는 가설 확인 항목은 칩 자리에 "자료 근거 없이 세운 가설"이라고 알린다.
  const hasNote = chips.length === 0 && isHypothesis;
  return { chips, slideId, hasNote, hasSlide: chips.length > 0 || hasNote };
}

/** 칸 안의 항목 하나: 태그·문장은 늘 보이고, 근거(칩 또는 가설 안내)는 슬라이드로 펼친다. */
function Entry({
  tag,
  text,
  basis,
  isOpen,
}: {
  tag?: ReactNode;
  text: string;
  basis: EntryBasis;
  isOpen: boolean;
}) {
  return (
    <li className="border-t border-line3 pt-3.5">
      <div className="flex flex-col gap-2">
        {tag}
        <p className={ITEM_TEXT}>{text}</p>
      </div>
      {basis.hasSlide && (
        <BasisSlide id={basis.slideId} isOpen={isOpen} spaceClassName="mt-2">
          {basis.hasNote ? (
            <p className="text-caption text-cap">{HYPOTHESIS_NOTE}</p>
          ) : (
            <BasisChipList chips={basis.chips} label="근거" />
          )}
        </BasisSlide>
      )}
    </li>
  );
}

/** 강점·약점·해 볼 것. 묶음 제목과 설명은 바탕 위에 두고 세 칸만 카드로 둔다. 넓은 화면에서 세 칸 높이를 맞춘다. */
export function StrengthsWeaknessesActions({ trend }: { trend: IdeaTrend }) {
  const baseId = useId();
  const headingId = `${baseId}-title`;
  const [isOpen, setIsOpen] = useState(false);
  const { strengths, weaknesses, actions } = trend.interpretation;
  const { facts } = trend;

  const strengthBasis = strengths.map((item, index) =>
    entryBasis(`${baseId}-strength-${index}`, item.basis, facts, false),
  );
  const weaknessBasis = weaknesses.map((item, index) =>
    entryBasis(`${baseId}-weakness-${index}`, item.basis, facts, false),
  );
  const actionBasis = actions.map((item, index) =>
    entryBasis(`${baseId}-action-${index}`, item.basis, facts, item.kind === '가설 확인'),
  );
  const slideIds = [...strengthBasis, ...weaknessBasis, ...actionBasis]
    .filter((basis) => basis.hasSlide)
    .map((basis) => basis.slideId);
  const hasBasis = slideIds.length > 0;

  return (
    <section aria-labelledby={headingId} className="flex flex-col">
      <SectionHead
        number={2}
        titleId={headingId}
        title="강점 · 약점 · 해 볼 것"
        action={
          hasBasis && (
            <BasisToggleButton
              isOpen={isOpen}
              controls={slideIds.join(' ')}
              onToggle={() => setIsOpen((previous) => !previous)}
            />
          )
        }
      >
        <p className="text-body-sm text-sub">
          종합 해석을 강점·약점과 다음에 해 볼 일로 나눴어요.
          {hasBasis && ' 근거는 버튼을 누르면 보여요.'}
        </p>
      </SectionHead>

      <div className="mt-3 flex flex-col gap-3 xl:grid xl:grid-cols-3 xl:items-stretch">
        <Column
          title="강점"
          count={strengths.length}
          dot="primary"
          emptyText="자료로 말할 수 있는 강점이 없습니다."
        >
          {strengths.map((item, index) => (
            <Entry key={item.text} text={item.text} basis={strengthBasis[index]} isOpen={isOpen} />
          ))}
        </Column>

        <Column
          title="약점"
          count={weaknesses.length}
          dot="point"
          emptyText="자료에서 짚은 약점이 없습니다."
        >
          {weaknesses.map((item, index) => (
            <Entry
              key={item.text}
              tag={<TagBadge kind="weak">{item.label}</TagBadge>}
              text={item.text}
              basis={weaknessBasis[index]}
              isOpen={isOpen}
            />
          ))}
        </Column>

        <Column
          title="해 볼 것"
          count={actions.length}
          dot="ok"
          emptyText="제안할 것이 없습니다."
          isScrollable
        >
          {actions.map((item, index) => (
            <Entry
              key={item.text}
              tag={<TagBadge kind={ACTION_TAG_KIND[item.kind]}>{item.kind}</TagBadge>}
              text={item.text}
              basis={actionBasis[index]}
              isOpen={isOpen}
            />
          ))}
        </Column>
      </div>
    </section>
  );
}
