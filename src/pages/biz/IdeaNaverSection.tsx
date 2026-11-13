import { type ComponentProps, type ReactNode, useId, useState } from 'react';
import { Notice, TabChip } from '../../components/ui';
import { cx } from '../../components/ui/classNames';
import { DirectionBadge, StatTile } from './AnalysisBadges';
import { SectionHead } from './SectionHead';
import type {
  CompoundTrendCard,
  ElementTrendCard,
  IdeaElement,
  IdeaTrend,
  TrendCard,
  TrendWeeklyPoint,
} from './ideaAnalysisTypes';
import {
  ageBars,
  buildSparkline,
  compoundCandidateTerms,
  directionBadge,
  elementTypeLabel,
  genderBar,
  SPARKLINE_HEIGHT,
  trendGroups,
  weekLabel,
} from './ideaAnalysisView';

/*
 * SCR-018 네이버 쇼핑인사이트 조회 결과(Figma 474:4266). 같은 분야·같은 요청의 카드끼리 탭으로 묶고(지수는 같은 묶음 안에서만 비교),
 * 카드마다 주별 클릭 지수·성별·연령 비중과 서버가 쓴 추이 문장을 보인다. 키워드 결과를 하나의 점수로 합치지 않는다(AIR-014).
 * 값이 없거나 조회에 실패한 카드는 수치 없이 안내 문구만 보인다(AIR-013, AC-04). 다시 조회 버튼은 없다(2026-11-05 새 시안).
 */

const DESCRIPTION =
  '상대 클릭 지수(같은 조회 안 최댓값 100)예요. 실제 클릭 수·구매자 비율·판매량이 아니며, 버튼(조회)이 다르면 크기를 비교하지 않아요.';
const NO_DATA_NOTICE = '이 기간에는 클릭 값이 없어요. 수치를 만들지 않았어요.';
const FAILED_NOTICE = '조회에 실패해 값을 알 수 없어요. 수치를 만들지 않았어요.';
const COMPOUND_NO_DATA_NOTICE =
  '조회 기간에 클릭 값이 없습니다. 이 상품에서 이 재료로 찾는 소비자는 아직 적어요(수요가 없다는 뜻은 아니에요).';
const GRID_COLUMNS: Record<number, string> = {
  1: 'xl:grid-cols-1',
  2: 'xl:grid-cols-2',
  3: 'xl:grid-cols-3',
};
const MAX_GRID_COLUMNS = 3;
/** 연령 막대와 성별 막대의 너비 비율(Figma 185.39 : 142.61) */
const AGE_FLEX = 'flex-[185.39]';
const GENDER_FLEX = 'flex-[142.61]';

const SPARKLINE_TONE = {
  up: 'text-ok',
  down: 'text-warn-ink',
  flat: 'text-sub',
  undetermined: 'text-sub',
} as const;

/** 주별 클릭 지수 그래프. 값이 없는 주는 0으로 그리지 않고 비워 둔다. 낭독용 목록을 함께 둔다. */
function Sparkline({
  weekly,
  tone,
}: {
  weekly: readonly TrendWeeklyPoint[];
  tone: keyof typeof SPARKLINE_TONE;
}) {
  const view = buildSparkline(weekly);
  return (
    <div
      className={cx('relative w-full rounded-sm bg-foot', SPARKLINE_TONE[tone])}
      style={{ height: SPARKLINE_HEIGHT }}
    >
      <svg
        aria-hidden="true"
        viewBox={`0 0 100 ${SPARKLINE_HEIGHT}`}
        preserveAspectRatio="none"
        className="absolute inset-0 size-full overflow-visible"
      >
        <line
          x1="1.82"
          x2="98.18"
          y1="10.4"
          y2="10.4"
          className="stroke-line"
          strokeDasharray="3 3"
          vectorEffect="non-scaling-stroke"
        />
        <line
          x1="1.82"
          x2="98.18"
          y1="93.6"
          y2="93.6"
          className="stroke-chart-muted"
          vectorEffect="non-scaling-stroke"
        />
        {view.segments.map((segment) => (
          <polyline
            key={segment[0].x}
            points={segment.map((point) => `${point.x},${point.y}`).join(' ')}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
      {view.dots.map((dot) => (
        <span
          key={dot.x}
          aria-hidden="true"
          data-sparkline-dot=""
          className="absolute block size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-current"
          style={{ left: `${dot.x}%`, top: dot.y }}
        />
      ))}
      <ol className="sr-only">
        {weekly.map((point) => (
          <li key={point.period}>
            {weekLabel(point.period)} {point.ratio === null ? '값 없음' : point.ratio}
          </li>
        ))}
      </ol>
    </div>
  );
}

function AgeChart({ share }: { share: Record<string, number> }) {
  const bars = ageBars(share);
  return (
    <div className={cx('flex min-w-0 flex-col gap-1', AGE_FLEX)}>
      <h5 className="text-micro font-bold text-sub">연령별 클릭 비중</h5>
      <ul className="flex min-h-14.5 items-end gap-0.75">
        {bars.map((bar) => (
          <li
            key={bar.label}
            aria-label={`${bar.label} ${bar.value}`}
            className="flex min-w-0 flex-1 flex-col items-center gap-0.5"
          >
            <span aria-hidden="true" className="text-nano text-sub">
              {bar.value}
            </span>
            <span
              aria-hidden="true"
              className={cx(
                'block w-full rounded-t-xs',
                bar.isTop ? 'bg-chart-main-strong' : 'bg-chart-range',
              )}
              style={{ height: bar.height }}
            />
          </li>
        ))}
      </ul>
      <ul aria-hidden="true" className="flex gap-0.75 text-center text-nano text-cap">
        {bars.map((bar) => (
          <li key={bar.label} className="min-w-0 flex-1">
            {bar.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

function GenderChart({ share }: { share: Record<string, number> }) {
  const bar = genderBar(share);
  if (!bar) return null;
  return (
    <div className={cx('flex min-w-0 flex-col gap-1.5', GENDER_FLEX)}>
      <h5 className="text-micro font-bold text-sub">성별 클릭 비중</h5>
      <span aria-hidden="true" className="relative block h-2.5 w-full overflow-hidden rounded-full">
        <span
          className="absolute inset-y-0 left-0 block bg-chart-main-soft"
          style={{ width: `${bar.femaleWidth}%` }}
        />
        <span
          className="absolute inset-y-0 right-0 block bg-chart-main-strong"
          style={{ width: `${100 - bar.femaleWidth}%` }}
        />
      </span>
      <p className="flex justify-between text-caption text-fg">
        <span>여 {bar.female}%</span>
        <span>남 {bar.male}%</span>
      </p>
    </div>
  );
}

/**
 * 값 없음·조회 실패 안내 상자(Figma 478:4358: sunk 배경, 모서리 8, 패딩 16, 13px, 줄 높이 1.6).
 * 공통 Notice(패딩 14/10)와 규격이 달라 이 카드 전용으로 둔다. 요소 카드도 같은 구조를 쓴다(Figma에는 합성어 카드만 있다).
 */
function NoValueBox({ children }: { children: ReactNode }) {
  return <p className="rounded-md bg-sunk p-4 text-body-sm leading-[1.6] text-sub">{children}</p>;
}

function CardHeader({
  id,
  caption,
  name,
  nameNote,
  badge,
}: {
  id: string;
  caption: string;
  name: string;
  nameNote?: string;
  badge: ComponentProps<typeof DirectionBadge>['view'];
}) {
  return (
    <div className="flex items-start gap-2">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="text-caption text-cap">{caption}</p>
        <div className="flex items-baseline gap-1.5">
          <h4 id={id} className="text-panel text-fg">
            {name}
          </h4>
          {nameNote && <span className="text-caption text-cap">{nameNote}</span>}
        </div>
      </div>
      <DirectionBadge view={badge} />
    </div>
  );
}

function CardFrame({
  titleId,
  children,
  sentence,
}: {
  titleId: string;
  children: ReactNode;
  /** 서버가 쓴 한 줄 추이 문장 */
  sentence: string;
}) {
  return (
    <section
      aria-labelledby={titleId}
      className="flex min-w-0 flex-col rounded-md border border-line bg-surface p-4"
    >
      <div className="flex flex-col gap-3">{children}</div>
      <div className="mt-auto pt-3">
        <p className="border-t border-line3 pt-2.5 text-body-sm leading-[1.6] text-fg2">
          {sentence}
        </p>
      </div>
    </section>
  );
}

function Weekly({
  card,
  tone,
  total,
}: {
  card: TrendCard;
  tone: keyof typeof SPARKLINE_TONE;
  total: number;
}) {
  const first = card.weekly[0];
  const last = card.weekly.at(-1);
  return (
    <div className="flex flex-col gap-1">
      <p className="text-caption text-cap">
        주별 클릭 지수 · 값 있는 주 {card.facts?.weeksWithData ?? 0}/{total}
      </p>
      <Sparkline weekly={card.weekly} tone={tone} />
      {first && last && (
        <p aria-hidden="true" className="flex justify-between text-micro text-cap">
          <span>{weekLabel(first.period)}</span>
          <span>{weekLabel(last.period)}</span>
        </p>
      )}
    </div>
  );
}

function Tiles({ facts }: { facts: NonNullable<TrendCard['facts']> }) {
  return (
    <div className="flex gap-1.5">
      <StatTile label="기간 평균 지수" value={String(facts.average)} />
      <StatTile
        label="앞 4주 → 최근 4주"
        value={
          facts.prevAvg === null || facts.lastAvg === null
            ? '판단 안 함'
            : `${facts.prevAvg} → ${facts.lastAvg}`
        }
      />
      <StatTile label="월 검색 수" value={facts.monthlySearches ?? '—'} />
    </div>
  );
}

function ElementCardView({ card }: { card: ElementTrendCard }) {
  const titleId = useId();
  const facts = card.facts;
  const caption = `${card.categoryName} 분야에서 조회`;
  const typeLabel = elementTypeLabel(card.type);

  if (!facts) {
    const isFailed = card.status === 'failed';
    return (
      <CardFrame titleId={titleId} sentence={card.trend}>
        <CardHeader
          id={titleId}
          caption={caption}
          name={card.term}
          nameNote={typeLabel}
          badge={{
            status: card.status === 'failed' ? 'failed' : 'no_data',
            label: isFailed ? '조회 실패' : '값 없음',
          }}
        />
        <NoValueBox>{isFailed ? FAILED_NOTICE : NO_DATA_NOTICE}</NoValueBox>
      </CardFrame>
    );
  }

  const badge = directionBadge(facts.direction, facts.changePct);
  const total = card.weekly.length;
  return (
    <CardFrame titleId={titleId} sentence={card.trend}>
      <CardHeader
        id={titleId}
        caption={caption}
        name={card.term}
        nameNote={typeLabel}
        badge={badge}
      />
      {facts.sparse && (
        <Notice tone="warn">
          클릭이 적어요 · {total}주 중 {facts.weeksWithData}주만 값이 있어 주별 값이 크게 흔들릴 수
          있어요.
        </Notice>
      )}
      <Weekly card={card} tone={facts.direction} total={total} />
      <Tiles facts={facts} />
      {(facts.ageShare || facts.genderShare) && (
        <div className="flex gap-3.5">
          {facts.ageShare && <AgeChart share={facts.ageShare} />}
          {facts.genderShare && <GenderChart share={facts.genderShare} />}
        </div>
      )}
    </CardFrame>
  );
}

function CompoundCardView({
  card,
  elements,
}: {
  card: CompoundTrendCard;
  elements: readonly IdeaElement[];
}) {
  const titleId = useId();
  const facts = card.facts;
  const caption = `${card.categoryName} 분야 · ${card.term} + ${card.productTerm}`;
  const candidates = compoundCandidateTerms(card, elements);
  const triedBox = (
    <div className="rounded-sm bg-foot px-2.5 py-2 text-caption leading-[1.6] text-fg2">
      {candidates && (
        <p>
          <span className="text-cap">후보(그대로 붙인 형태 먼저): </span>
          {candidates.join(', ')}
        </p>
      )}
      {card.tried.length > 0 && (
        <p>
          <span className="text-cap">확인한 형태: </span>
          {card.tried.join(', ')}
        </p>
      )}
    </div>
  );

  if (!facts) {
    const isFailed = card.status === 'failed';
    return (
      <CardFrame titleId={titleId} sentence={card.trend}>
        <CardHeader
          id={titleId}
          caption={caption}
          name={card.queriedTerm}
          badge={{
            status: card.status === 'failed' ? 'failed' : 'no_data',
            label: isFailed ? '조회 실패' : '값 없음',
          }}
        />
        <NoValueBox>{isFailed ? FAILED_NOTICE : COMPOUND_NO_DATA_NOTICE}</NoValueBox>
        {triedBox}
      </CardFrame>
    );
  }

  const total = card.weekly.length;
  return (
    <CardFrame titleId={titleId} sentence={card.trend}>
      <CardHeader
        id={titleId}
        caption={caption}
        name={card.queriedTerm}
        badge={directionBadge(facts.direction, facts.changePct)}
      />
      {facts.sparse && (
        <Notice tone="warn">
          클릭이 적어요 · {total}주 중 {facts.weeksWithData}주만 값이 있어 주별 값이 크게 흔들릴 수
          있어요.
        </Notice>
      )}
      <Weekly card={card} tone={facts.direction} total={total} />
      <Tiles facts={facts} />
      {triedBox}
    </CardFrame>
  );
}

/** 네이버 쇼핑인사이트 조회 결과. 분야별 탭 → 카드. */
export function IdeaNaverSection({
  trend,
  elements,
  sectionNumber,
}: {
  trend: IdeaTrend;
  elements: readonly IdeaElement[];
  /** 섹션 머리의 동그라미 번호(ROC-320). 없으면 번호를 그리지 않는다. */
  sectionNumber?: number;
}) {
  const headingId = useId();
  const groups = trendGroups(trend);
  const [selectedKey, setSelectedKey] = useState(groups[0]?.key);
  const group = groups.find((item) => item.key === selectedKey) ?? groups[0];
  if (!group) return null;
  const columns = GRID_COLUMNS[Math.min(group.cards.length, MAX_GRID_COLUMNS)];

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <SectionHead number={sectionNumber} titleId={headingId} title="네이버 쇼핑인사이트 조회 결과">
        <p className="text-body-sm text-sub">{DESCRIPTION}</p>
      </SectionHead>
      <div className="flex flex-wrap gap-2">
        {groups.map((item) => (
          <TabChip
            key={item.key}
            selected={item.key === group.key}
            onClick={() => setSelectedKey(item.key)}
          >
            {item.label}
          </TabChip>
        ))}
      </div>
      <Notice>{group.notice}</Notice>
      <div className={cx('flex flex-col gap-3 xl:grid', columns)}>
        {group.cards.map((card) =>
          card.groupScope === 'elements' ? (
            <ElementCardView key={`e:${card.term}`} card={card} />
          ) : (
            <CompoundCardView
              key={`c:${card.term}:${card.queriedTerm}`}
              card={card}
              elements={elements}
            />
          ),
        )}
      </div>
    </section>
  );
}
