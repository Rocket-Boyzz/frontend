import { type CSSProperties, type ReactNode, useId } from 'react';
import { cx, FOCUS_RING } from '../../components/ui/classNames';
import { forestAxis, percentOf, scaleLinear } from './chartScale';
import {
  AGE_GROUPS,
  crossGroup,
  GENDER_LABEL,
  GENDERS,
  type Gender,
  segmentOf,
} from './dashboardGroups';
import { EMPTY_VALUE, formatCount, formatIntervalRange, formatRate } from './dashboardFormat';
import type { ProductMetrics, Ratio, SegmentMetric } from './dashboardTypes';
import { RateText } from './RateText';

/*
 * SCR-023 고객군별 반응(ROC-55, FR-036). 데스크톱은 Figma 117:2075 점·구간 그림과 117:2123 연령대×성별 표,
 * 모바일은 123:2514 목록과 같은 표(가로 스크롤). 고객군 순서·칸 수는 고정이다(지표 정의 4절).
 * 조회자 30명 미만 고객군은 값을 보이되 "표본 적음"으로 구분하고, 순위·강조색을 주지 않는다(지표 정의 5절).
 */

type Tone = 'key' | 'normal' | 'small';

interface SegmentRow {
  item: SegmentMetric;
  label: string;
  tone: Tone;
  interval?: { lower: Ratio; upper: Ratio };
}

function toneOf(item: SegmentMetric, keyTargets: readonly string[]): Tone {
  if (item.smallSample) return 'small';
  return keyTargets.includes(item.group) ? 'key' : 'normal';
}

export interface SegmentPanelsProps {
  metrics: ProductMetrics;
}

/**
 * 고객군 패널 묶음. 데스크톱은 고객군 반응 + 연령대×성별 표가 한 줄 2열(Figma 117:2074, 간격 16).
 * 고객군이 모두 비었으면 그리지 않는다(빈 상태는 ROC-57).
 */
export function SegmentPanels({ metrics }: SegmentPanelsProps) {
  const { ageGroup, gender, ageGroupGender } = metrics.segments;
  if (ageGroup.length + gender.length + ageGroupGender.length === 0) return null;

  const keyTargets = metrics.proposed?.keyTargetGroups ?? [];
  const intervals = metrics.proposed?.segmentIntervals ?? [];
  const rowOf = (items: SegmentMetric[], group: string, label: string): SegmentRow => {
    const item = segmentOf(items, group);
    return {
      item,
      label,
      tone: toneOf(item, keyTargets),
      interval: intervals.find((interval) => interval.group === group),
    };
  };
  const ageRows = AGE_GROUPS.map((age) => rowOf(ageGroup, age, age));
  const genderRows = GENDERS.map((g) => rowOf(gender, g, GENDER_LABEL[g]));

  return (
    <div className="grid gap-5 xl:grid-cols-2 xl:gap-4">
      <ForestPanel ageRows={ageRows} genderRows={genderRows} overall={metrics.conversionRate} />
      <SegmentListPanel ageRows={ageRows} genderRows={genderRows} />
      <CrossTablePanel items={ageGroupGender} keyTargets={keyTargets} />
    </div>
  );
}

const PANEL_CLASS =
  'flex flex-col gap-3 rounded-md border border-line3 bg-surface px-3.5 py-4 xl:p-5';

/** "45.1% · 82명", 조회자 0명은 "- · 0명"(뜻은 화면 읽기 프로그램에 "조회자 없음") */
function RateAndCount({ item }: { item: SegmentMetric }) {
  return (
    <>
      <RateText rate={item.rate} /> · {formatCount(item.uniqueViewers)}
    </>
  );
}

/* ----- 데스크톱 점·구간 그림(Figma 117:2078, 너비 526) ----- */

const FOREST_WIDTH = 526;
const FOREST_HEIGHT = 300;
/** 0%·축 끝 x */
const AXIS_LEFT = 80;
const AXIS_RIGHT = 418;
const VALUE_LEFT = 430;
const GRID_TOP = 20;
const GRID_BOTTOM = 270;
const ROW_GAP = 24;
const AGE_HEADER_TOP = 24;
const GENDER_HEADER_TOP = AGE_HEADER_TOP + ROW_GAP * (AGE_GROUPS.length + 1);

const fx = (value: number) => percentOf(value, FOREST_WIDTH);

const TONE_MARK: Record<Tone, string> = {
  key: 'bg-chart-highlight',
  normal: 'bg-chart-main',
  small: 'bg-chart-muted',
};
const TONE_LABEL: Record<Tone, string> = {
  key: 'text-body-sm-strong text-fg',
  normal: 'text-caption text-fg',
  small: 'text-caption text-cap',
};
const TONE_VALUE: Record<Tone, string> = {
  key: 'text-fg',
  normal: 'text-fg',
  small: 'text-cap',
};

interface RowsProps {
  ageRows: SegmentRow[];
  genderRows: SegmentRow[];
}

function ForestPanel({ ageRows, genderRows, overall }: RowsProps & { overall: Ratio | null }) {
  const titleId = useId();
  const rows = [...ageRows, ...genderRows];
  // 구간(0~1로 잘린 윌슨 구간)과 점(rate)을 둘 다 본다. 구매자가 조회자보다 많은 칸은 rate가 1을 넘어 구간 밖에 놓인다(ROC-54).
  const axis = forestAxis(
    Math.max(
      0,
      overall ?? 0,
      ...rows.flatMap((row) => [row.interval?.upper ?? 0, row.item.rate ?? 0]),
    ),
  );
  const xOf = (value: number) => scaleLinear(value, axis.max, AXIS_LEFT, AXIS_RIGHT);

  return (
    <section aria-labelledby={titleId} className={cx(PANEL_CLASS, 'max-xl:hidden')}>
      <h3 id={titleId} className="text-panel text-fg">
        고객군별 반응 · 연령대 · 성별
      </h3>
      <p className="text-caption text-sub">
        점은 전환율, 선은 95% 구간, 세로 점선은 전체 전환율. 회색은 조회자 30명 미만(표본
        적음)입니다.
      </p>
      <div role="group" aria-labelledby={titleId}>
        <div
          aria-hidden="true"
          data-testid="forest-plot"
          className="relative w-full overflow-hidden"
          style={{ height: FOREST_HEIGHT }}
        >
          {axis.ticks.map((tick) => (
            <div key={tick}>
              <div
                className="absolute w-px bg-line3"
                style={{ left: fx(xOf(tick)), top: GRID_TOP, height: GRID_BOTTOM - GRID_TOP }}
              />
              <span
                className="absolute -translate-x-1/2 text-caption text-cap"
                style={{ left: fx(xOf(tick)), top: GRID_BOTTOM + 6 }}
              >
                {Math.round(tick * 100)}%
              </span>
            </div>
          ))}
          {overall !== null && (
            <>
              <div
                className="absolute w-[1.5px] -translate-x-1/2 bg-[repeating-linear-gradient(180deg,var(--color-fg2)_0_4px,transparent_4px_7px)]"
                style={{ left: fx(xOf(overall)), top: GRID_TOP, height: GRID_BOTTOM - GRID_TOP }}
              />
              <span
                className="absolute -translate-x-1/2 text-caption whitespace-nowrap text-sub"
                style={{ left: fx(xOf(overall)), top: 2 }}
              >
                전체 {formatRate(overall)}
              </span>
            </>
          )}
          <GroupHeader top={AGE_HEADER_TOP}>연령대</GroupHeader>
          {ageRows.map((row, index) => (
            <ForestRow
              key={row.item.group}
              row={row}
              top={AGE_HEADER_TOP + ROW_GAP * (index + 1)}
              xOf={xOf}
            />
          ))}
          <GroupHeader top={GENDER_HEADER_TOP}>성별</GroupHeader>
          {genderRows.map((row, index) => (
            <ForestRow
              key={row.item.group}
              row={row}
              top={GENDER_HEADER_TOP + ROW_GAP * (index + 1)}
              xOf={xOf}
            />
          ))}
        </div>
        <SegmentTable rows={rows} />
      </div>
    </section>
  );
}

function GroupHeader({ top, children }: { top: number; children: ReactNode }) {
  return (
    <span className="absolute left-0 text-body-sm-strong text-fg" style={{ top }}>
      {children}
    </span>
  );
}

function ForestRow({
  row,
  top,
  xOf,
}: {
  row: SegmentRow;
  top: number;
  xOf: (value: number) => number;
}) {
  const { item, tone, interval } = row;
  const mark = TONE_MARK[tone];
  const lineStyle: CSSProperties | undefined = interval && {
    left: fx(xOf(interval.lower)),
    width: fx(xOf(interval.upper) - xOf(interval.lower)),
    top: top + 8,
  };
  return (
    <div data-group={item.group} data-tone={tone}>
      <span className={cx('absolute left-0 whitespace-nowrap', TONE_LABEL[tone])} style={{ top }}>
        {row.label}
      </span>
      {lineStyle && <span className={cx('absolute h-0.5', mark)} style={lineStyle} />}
      {item.rate !== null && (
        <span
          className={cx('absolute size-2.5 -translate-x-1/2 rounded-full', mark)}
          style={{ left: fx(xOf(item.rate)), top: top + 4 }}
        />
      )}
      <span
        className={cx('absolute text-caption whitespace-nowrap', TONE_VALUE[tone])}
        style={{ left: fx(VALUE_LEFT), top }}
      >
        <RateAndCount item={item} />
      </span>
    </div>
  );
}

/** 고객군 수치 표(화면 읽기 프로그램용, NFR-012) */
function SegmentTable({ rows }: { rows: SegmentRow[] }) {
  return (
    <table className="sr-only">
      <caption>고객군별 반응 수치</caption>
      <thead>
        <tr>
          <th scope="col">고객군</th>
          <th scope="col">가상 구매 전환율</th>
          <th scope="col">95% 구간</th>
          <th scope="col">조회자</th>
          <th scope="col">비고</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ item, label, tone, interval }) => (
          <tr key={item.group}>
            <th scope="row">{label}</th>
            <td>
              <RateText rate={item.rate} />
            </td>
            <td>{interval ? formatIntervalRange(interval) : EMPTY_VALUE}</td>
            <td>{formatCount(item.uniqueViewers)}</td>
            <td>{tone === 'small' ? '표본 적음' : tone === 'key' ? '핵심 타깃 후보' : ''}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* ----- 모바일 목록(Figma 123:2514) ----- */

/**
 * 핵심 타깃 후보 연령대를 먼저, 그다음 나머지 연령대·성별 순서. 소표본은 값과 조회자 수를 보이되
 * "표본 적음"을 붙이고 흐리게 둔다(지표 정의 5.1). Figma는 소표본을 "10대·50대+ 표본 적음"으로 묶었다.
 */
function SegmentListPanel({ ageRows, genderRows }: RowsProps) {
  const titleId = useId();
  const keyRows = ageRows.filter((row) => row.tone === 'key');
  const ordered = [...keyRows, ...[...ageRows, ...genderRows].filter((row) => row.tone !== 'key')];
  return (
    <section aria-labelledby={titleId} className={cx(PANEL_CLASS, 'gap-2.5 xl:hidden')}>
      <h3 id={titleId} className="text-panel text-fg">
        고객군별 반응
      </h3>
      <ul className="flex flex-col gap-2.5">
        {ordered.map(({ item, label, tone }) => (
          <li
            key={item.group}
            className={cx(
              'flex items-start justify-between gap-2 text-body-sm whitespace-nowrap',
              tone === 'small' ? 'text-cap' : 'text-fg',
            )}
          >
            <span className={cx(tone === 'key' && 'font-bold')}>
              {tone === 'key' ? `${label} · 핵심 타깃 후보` : label}
            </span>
            <span>
              <RateAndCount item={item} />
              {tone === 'small' && ' · 표본 적음'}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-caption text-cap">연령대×성별 히트맵은 가로 스크롤 표로 표시</p>
    </section>
  );
}

/* ----- 연령대×성별 표(Figma 117:2126) ----- */

function CrossTablePanel({
  items,
  keyTargets,
}: {
  items: readonly SegmentMetric[];
  keyTargets: readonly string[];
}) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className={PANEL_CLASS}>
      <h3 id={titleId} className="text-panel text-fg">
        누가 샀나 · 연령대 × 성별 구매 전환
      </h3>
      <p className="text-caption text-sub">
        n = 조회자 수. 흐린 칸은 표본 적음, 테두리 칸은 핵심 타깃 후보입니다.
      </p>
      {/* 좁은 화면은 가로로 스크롤한다(Figma 123:2514 안내). 스크롤 영역이라 키보드로 포커스할 수 있게 둔다. */}
      <div
        tabIndex={0}
        role="group"
        aria-labelledby={titleId}
        className={cx('overflow-x-auto rounded-sm', FOCUS_RING)}
      >
        <table
          aria-labelledby={titleId}
          className="w-full table-fixed border-separate border-spacing-0 border border-line whitespace-nowrap"
        >
          <thead>
            <tr className="bg-sunk">
              <th scope="col" className="p-2 text-body-sm-strong text-fg">
                연령대
              </th>
              {GENDERS.map((gender) => (
                <th key={gender} scope="col" className="p-2 text-body-sm-strong text-fg">
                  {GENDER_LABEL[gender]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {AGE_GROUPS.map((age) => (
              <tr key={age}>
                <th
                  scope="row"
                  className="border-t border-line3 px-2 py-2.5 text-body-sm-strong text-fg"
                >
                  {age}
                </th>
                {GENDERS.map((gender) => (
                  <CrossCell
                    key={gender}
                    age={age}
                    gender={gender}
                    item={segmentOf(items, crossGroup(age, gender))}
                    keyTargets={keyTargets}
                  />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const CELL_CLASS: Record<Tone, string> = {
  key: 'border-2 border-fg bg-chart-highlight',
  normal: 'border-t border-line3 bg-tint',
  small: 'border-t border-line3 bg-sunk',
};

function CrossCell({
  age,
  gender,
  item,
  keyTargets,
}: {
  age: string;
  gender: Gender;
  item: SegmentMetric;
  keyTargets: readonly string[];
}) {
  const tone = toneOf(item, keyTargets);
  const isSmall = tone === 'small';
  return (
    <td data-key-target={tone === 'key' ? '' : undefined} className={cx('p-2', CELL_CLASS[tone])}>
      <span className="sr-only">
        {age}·{GENDER_LABEL[gender]}
        {tone === 'key' && ' · 핵심 타깃 후보'}
      </span>
      <span className="flex flex-col items-center gap-0.5">
        <span className={isSmall ? 'text-body-sm text-sub' : 'text-body-sm-strong text-fg'}>
          <RateText rate={item.rate} />
        </span>
        <span className={cx('text-caption', tone === 'key' ? 'text-fg2' : 'text-cap')}>
          n={formatCount(item.uniqueViewers, '')}
          {isSmall && ' · 표본 적음'}
        </span>
      </span>
    </td>
  );
}
