import { type CSSProperties, type ReactNode, useId } from 'react';
import { cx } from '../../components/ui/classNames';
import {
  barCountAxis,
  columnCenter,
  labelEvery,
  mobileRateRange,
  percentOf,
  scaleLinear,
  trendRateAxis,
} from './chartScale';
import { isSmallTrendPoint } from './dashboardGroups';
import {
  EMPTY_VALUE,
  formatCount,
  formatDayLabel,
  formatIntervalRange,
  formatRate,
  formatWeekRange,
  weekNumber,
} from './dashboardFormat';
import type { ProductMetrics, Ratio, TrendPoint, TrendUnit } from './dashboardTypes';
import { RateText } from './RateText';

/*
 * SCR-023 기간별 추이(ROC-55, FR-035). 차트 라이브러리 없이 Figma 좌표(그림 너비 1110px)로 위치를 구해
 * 가로는 그림 너비에 대한 %, 세로는 px로 놓는다. 데스크톱은 Figma 116:2061(주별)·124:2473(일별),
 * 모바일은 막대 목록 123:2451.
 * 추이의 uniqueBuyers는 "그 칸에서 처음 조회한 뒤 7일 안에 구매한 조회자"라 핵심 지표 카드의 "가상 구매자"(기간 전체 고유
 * 구매자)와 뜻이 달라 "구매 전환자"로 쓴다(사용자 결정, 지표 정의 3.4). 칸 값을 더해 기간 전체 값으로 쓰지 않는다.
 */

/** Figma plot 너비(패널 1152 − 안쪽 여백 20×2 − 테두리) */
const PLOT_WIDTH = 1110;
/** 그림 왼쪽 끝(축 글자 자리 다음) */
const PLOT_LEFT = 60;
/** 축 글자 오른쪽 끝 x */
const AXIS_LABEL_RIGHT = 52;

interface UnitLayout {
  height: number;
  /** 조회자 막대 0명 y·눈금 끝 y */
  barBase: number;
  barTop: number;
  /** 축 끝 위로 막대가 넘쳐도 되는 높이. 주별은 막대 위 숫자(18px) 자리를 뺀다. */
  headroom: number;
  /** x축 글자 하나에 필요한 칸 너비(이보다 좁으면 건너뜀) */
  labelSpacing: number;
  /** "가상 구매 전환율" 글자 y */
  rateTitleTop: number;
  /** 전환율 0% y·눈금 끝 y */
  rateBottom: number;
  rateTop: number;
  /** 그림 오른쪽 끝 x */
  right: number;
  xLabelTop: number;
  pointSize: number;
}

const LAYOUT: Record<TrendUnit, UnitLayout> = {
  week: {
    height: 380,
    barBase: 160,
    barTop: 30,
    headroom: 12,
    labelSpacing: 76,
    rateTitleTop: 178,
    rateBottom: 330,
    rateTop: 210,
    right: 1030,
    xLabelTop: 340,
    pointSize: 12,
  },
  day: {
    height: 410,
    barBase: 150,
    barTop: 54,
    headroom: 54,
    labelSpacing: 40,
    rateTitleTop: 168,
    rateBottom: 360,
    rateTop: 210,
    right: 1080,
    xLabelTop: 370,
    pointSize: 10,
  },
};

/** 주별 막대 너비 56px(Figma), 일별은 칸 너비의 55%(26.7 / 48.6) */
const WEEK_BAR_WIDTH = 56;
const DAY_BAR_RATIO = 0.55;
/** 95% 구간이 축 끝보다 높을 때 그리는 한계(축 끝의 115%) */
const INTERVAL_OVERFLOW = 1.15;

const UNIT_TEXT: Record<TrendUnit, { head: string; listTitle: string }> = {
  week: { head: '주 단위 · 월요일 시작', listTitle: '주별 가상 구매 전환율' },
  day: { head: '일 단위 · Asia/Seoul 기준', listTitle: '일별 가상 구매 전환율' },
};

/**
 * 추이 설명. 주별 칸이 1개면 "합이 전체보다 크다"는 비교가 성립하지 않아 그 문장을 뺀다(ROC-57, ROC-55 화면 수정).
 */
function caption(unit: TrendUnit, count: number): string {
  const weekly = '위는 주마다 따로 센 조회자·구매 전환자, 아래는 주별 전환율과 95% 구간입니다.';
  return unit === 'week'
    ? count > 1
      ? `${weekly} 주마다 따로 세기 때문에 주별 조회자의 합은 ${count}주 전체 조회자보다 큽니다.`
      : weekly
    : '위는 하루 단위 조회자·구매 전환자, 아래는 일별 전환율과 95% 구간(옅은 띠)입니다. 하루 표본이 작아 띠가 넓으니 흐름만 보고, 판단은 주 단위로 하세요.';
}

interface TrendRow {
  point: TrendPoint;
  interval?: { lower: Ratio; upper: Ratio };
  isSmall: boolean;
  /** 주별 "1주차", 일별 "10/5" */
  label: string;
  /** 주별 "10/05~10/11" */
  subLabel?: string;
  /** 모바일 목록 이름: 주별 "1주차 10/05~", 일별 "10/5" */
  listLabel: string;
}

function toRows(metrics: ProductMetrics, unit: TrendUnit): TrendRow[] {
  const intervals = metrics.proposed?.trendIntervals ?? [];
  return metrics.trend.map((point) => {
    const interval = intervals.find((item) => item.period === point.period);
    const base = { point, interval, isSmall: isSmallTrendPoint(point) };
    if (unit === 'day') {
      const label = formatDayLabel(point.period);
      return { ...base, label, listLabel: label };
    }
    const week = `${weekNumber(point.period, metrics.collection.listedAt)}주차`;
    const range = formatWeekRange(point.period);
    return { ...base, label: week, subLabel: range, listLabel: `${week} ${range.split('~')[0]}~` };
  });
}

export interface TrendPanelProps {
  metrics: ProductMetrics;
  unit: TrendUnit;
}

/** 기간별 추이. 데스크톱은 막대+선 차트, 모바일은 막대 목록. 칸이 없으면 그리지 않는다(빈 상태는 ROC-57). */
export function TrendPanel({ metrics, unit }: TrendPanelProps) {
  if (metrics.trend.length === 0) return null;
  const rows = toRows(metrics, unit);
  // 비교할 기존 상품이 없어 평균이 null이면 기준선을 그리지 않는다.
  const baseline = metrics.proposed?.categoryBaseline?.conversionRate ?? undefined;
  return (
    <>
      <TrendChartPanel rows={rows} unit={unit} baseline={baseline} />
      <TrendListPanel rows={rows} unit={unit} baseline={baseline} />
    </>
  );
}

interface PanelBodyProps {
  rows: TrendRow[];
  unit: TrendUnit;
  baseline: Ratio | undefined;
}

function LegendKey({ swatch, children }: { swatch: string; children: ReactNode }) {
  return (
    <span className="flex items-center gap-1.5 whitespace-nowrap">
      <span aria-hidden="true" className={cx('shrink-0', swatch)} />
      {children}
    </span>
  );
}

function TrendChartPanel({ rows, unit, baseline }: PanelBodyProps) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-2.5 rounded-md border border-line3 bg-surface p-5 max-xl:hidden"
    >
      <div className="flex items-center justify-between gap-3">
        <h3 id={titleId} className="text-panel text-fg">
          기간별 추이
        </h3>
        <span className="text-caption whitespace-nowrap text-cap">{UNIT_TEXT[unit].head}</span>
      </div>
      <p className="text-caption text-sub">{caption(unit, rows.length)}</p>
      <div className="flex flex-wrap items-center gap-x-4 text-caption text-sub">
        <LegendKey swatch="size-2.5 bg-chart-band">조회자</LegendKey>
        <LegendKey swatch="size-2.5 bg-chart-main">구매 전환자</LegendKey>
        <LegendKey swatch="size-2.5 bg-chart-band">95% 구간</LegendKey>
        {baseline !== undefined && (
          <LegendKey swatch="h-0.5 w-4 bg-chart-reference">기존 상품 평균 전환율</LegendKey>
        )}
        <span className="whitespace-nowrap">빈 원 = 조회자 30명 미만</span>
      </div>
      <div role="group" aria-labelledby={titleId}>
        <TrendPlot rows={rows} unit={unit} baseline={baseline} />
        <TrendTable rows={rows} unit={unit} />
      </div>
    </section>
  );
}

/** 가로 Figma px → 그림 너비 % */
const x = (value: number) => percentOf(value, PLOT_WIDTH);

function hLine(top: number, right: number): CSSProperties {
  return { top, left: x(PLOT_LEFT), width: x(right - PLOT_LEFT) };
}

function axisLabel(top: number): CSSProperties {
  return { top: top - 8, right: x(PLOT_WIDTH - AXIS_LABEL_RIGHT) };
}

/** 정수 % 눈금 "40%" */
function tickPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function TrendPlot({ rows, unit, baseline }: PanelBodyProps) {
  const layout = LAYOUT[unit];
  const count = rows.length;
  const countAxis = barCountAxis(
    Math.max(...rows.map((row) => row.point.uniqueViewers)),
    layout.barBase - layout.barTop,
    layout.headroom,
  );
  // 칸이 좁으면 x축 글자·막대 위 숫자·점 옆 값을 건너뛴다(수치 표에는 모두 있다).
  const every = labelEvery(count, PLOT_LEFT, layout.right, layout.labelSpacing);
  const showLabel = (index: number) => index % every === 0;
  const rateAxis = trendRateAxis(Math.max(0, ...rows.map((row) => row.point.conversionRate ?? 0)));
  const countY = (value: number) =>
    scaleLinear(value, countAxis.max, layout.barBase, layout.barTop);
  const rateLimit = rateAxis.max * INTERVAL_OVERFLOW;
  const rateY = (value: number) =>
    scaleLinear(Math.min(value, rateLimit), rateAxis.max, layout.rateBottom, layout.rateTop);
  const centerX = (index: number) => columnCenter(index, count, PLOT_LEFT, layout.right);
  const barWidth =
    unit === 'week' ? WEEK_BAR_WIDTH : ((layout.right - PLOT_LEFT) / count) * DAY_BAR_RATIO;

  // 선은 전환율이 있는 칸끼리만 잇는다(조회자 0명 칸에서 끊김).
  const lineRuns: { cx: number; cy: number }[][] = [];
  const bandRuns: { cx: number; upper: number; lower: number }[][] = [];
  rows.forEach((row, index) => {
    const rate = row.point.conversionRate;
    if (rate === null) {
      lineRuns.push([]);
      bandRuns.push([]);
      return;
    }
    if (lineRuns.length === 0) lineRuns.push([]);
    lineRuns[lineRuns.length - 1].push({ cx: centerX(index), cy: rateY(rate) });
    if (row.interval) {
      if (bandRuns.length === 0) bandRuns.push([]);
      bandRuns[bandRuns.length - 1].push({
        cx: centerX(index),
        upper: rateY(row.interval.upper),
        lower: rateY(row.interval.lower),
      });
    }
  });

  return (
    <div
      aria-hidden="true"
      data-testid="trend-plot"
      className="relative w-full overflow-hidden"
      style={{ height: layout.height }}
    >
      {/* 조회자·구매자 축 */}
      {countAxis.ticks.map((tick) => (
        <div key={`count-${tick}`}>
          <div className="absolute h-px bg-line3" style={hLine(countY(tick), layout.right)} />
          <span className="absolute text-caption text-cap" style={axisLabel(countY(tick))}>
            {tick}
          </span>
        </div>
      ))}
      {rows.map((row, index) => {
        const left = x(centerX(index) - barWidth / 2);
        const width = x(barWidth);
        const viewersTop = countY(row.point.uniqueViewers);
        const buyersTop = countY(row.point.uniqueBuyers);
        return (
          <div key={`bar-${row.point.period}`}>
            <div
              className="absolute bg-chart-band"
              style={{ left, width, top: viewersTop, height: layout.barBase - viewersTop }}
            />
            <div
              className="absolute bg-chart-main"
              style={{ left, width, top: buyersTop, height: layout.barBase - buyersTop }}
            />
            {unit === 'week' && showLabel(index) && (
              <span
                className="absolute -translate-x-1/2 text-caption whitespace-nowrap text-sub"
                style={{ left: x(centerX(index)), top: viewersTop - 18 }}
              >
                {formatCount(row.point.uniqueViewers)}
              </span>
            )}
          </div>
        );
      })}

      {/* 전환율 축 */}
      <span
        className="absolute text-caption text-sub"
        style={{ left: x(PLOT_LEFT), top: layout.rateTitleTop }}
      >
        가상 구매 전환율
      </span>
      {rateAxis.ticks.map((tick) => (
        <div key={`rate-${tick}`}>
          <div className="absolute h-px bg-line3" style={hLine(rateY(tick), layout.right)} />
          <span className="absolute text-caption text-cap" style={axisLabel(rateY(tick))}>
            {tickPercent(tick)}
          </span>
        </div>
      ))}

      <svg
        className="absolute inset-0 size-full"
        viewBox={`0 0 ${PLOT_WIDTH} ${layout.height}`}
        preserveAspectRatio="none"
      >
        {unit === 'day' &&
          bandRuns
            .filter((run) => run.length > 1)
            .map((run) => (
              <polygon
                key={`band-${run[0].cx}`}
                className="fill-chart-band"
                opacity={0.7}
                points={[
                  ...run.map((p) => `${p.cx},${p.upper}`),
                  ...[...run].reverse().map((p) => `${p.cx},${p.lower}`),
                ].join(' ')}
              />
            ))}
        {lineRuns
          .filter((run) => run.length > 1)
          .map((run) => (
            <polyline
              key={`line-${run[0].cx}`}
              className="stroke-chart-main"
              fill="none"
              strokeWidth={2}
              vectorEffect="non-scaling-stroke"
              points={run.map((p) => `${p.cx},${p.cy}`).join(' ')}
            />
          ))}
      </svg>

      {baseline !== undefined && (
        <>
          <div
            className="absolute h-[1.5px] bg-[repeating-linear-gradient(90deg,var(--color-chart-reference)_0_6px,transparent_6px_10px)]"
            style={hLine(rateY(baseline) - 0.75, layout.right)}
          />
          <span
            className="absolute text-caption whitespace-nowrap text-cap"
            style={
              unit === 'week'
                ? { left: x(layout.right + 6), top: rateY(baseline) - 8 }
                : { right: x(PLOT_WIDTH - layout.right + 1), top: rateY(baseline) - 18 }
            }
          >
            기존 {formatRate(baseline)}
          </span>
        </>
      )}

      {rows.map((row, index) => {
        const rate = row.point.conversionRate;
        const center = centerX(index);
        return (
          <div key={`point-${row.point.period}`}>
            {unit === 'week' && row.interval && rate !== null && (
              <IntervalBar
                center={center}
                top={rateY(row.interval.upper)}
                bottom={rateY(row.interval.lower)}
              />
            )}
            {rate !== null && (
              <span
                data-point=""
                data-small-sample={row.isSmall}
                className={cx(
                  'absolute -translate-x-1/2 rounded-full border-2',
                  row.isSmall ? 'border-chart-main bg-surface' : 'border-surface bg-chart-main',
                )}
                style={{
                  left: x(center),
                  top: rateY(rate) - layout.pointSize / 2,
                  width: layout.pointSize,
                  height: layout.pointSize,
                }}
              />
            )}
            {unit === 'week' && rate !== null && showLabel(index) && (
              <span
                className="absolute text-body-sm-strong whitespace-nowrap text-fg"
                style={{ left: x(center + 10), top: rateY(rate) - 9 }}
              >
                {formatRate(rate)}
              </span>
            )}
            {showLabel(index) && (
              <span
                className={cx(
                  'absolute -translate-x-1/2 whitespace-nowrap',
                  unit === 'week' ? 'text-body-sm text-fg' : 'text-caption text-cap',
                )}
                style={{ left: x(center), top: layout.xLabelTop }}
              >
                {row.label}
              </span>
            )}
            {row.subLabel && showLabel(index) && (
              <span
                className="absolute -translate-x-1/2 text-caption whitespace-nowrap text-cap"
                style={{ left: x(center), top: layout.xLabelTop + 18 }}
              >
                {row.subLabel}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** 주별 95% 구간 세로 막대와 위·아래 끝 가로선(Figma ci·ci-cap) */
function IntervalBar({ center, top, bottom }: { center: number; top: number; bottom: number }) {
  return (
    <>
      <span
        className="absolute w-0.5 -translate-x-1/2 bg-chart-main"
        style={{ left: x(center), top, height: bottom - top }}
      />
      <span
        className="absolute h-0.5 w-3 -translate-x-1/2 bg-chart-main"
        style={{ left: x(center), top }}
      />
      <span
        className="absolute h-0.5 w-3 -translate-x-1/2 bg-chart-main"
        style={{ left: x(center), top: bottom }}
      />
    </>
  );
}

/** 차트 수치를 글로 확인하는 표(화면 읽기 프로그램용, NFR-012) */
function TrendTable({ rows, unit }: { rows: TrendRow[]; unit: TrendUnit }) {
  return (
    <table className="sr-only">
      <caption>기간별 추이 수치</caption>
      <thead>
        <tr>
          <th scope="col">{unit === 'week' ? '주' : '날짜'}</th>
          <th scope="col">조회자</th>
          <th scope="col">구매 전환자</th>
          <th scope="col">가상 구매 전환율</th>
          <th scope="col">95% 구간</th>
          <th scope="col">표본</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.point.period}>
            <th scope="row">{row.subLabel ? `${row.label} ${row.subLabel}` : row.label}</th>
            <td>{formatCount(row.point.uniqueViewers)}</td>
            <td>{formatCount(row.point.uniqueBuyers)}</td>
            <td>
              <RateText rate={row.point.conversionRate} />
            </td>
            <td>{row.interval ? formatIntervalRange(row.interval) : EMPTY_VALUE}</td>
            <td>{row.isSmall ? '표본 적음' : ''}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** 모바일 막대 목록(Figma 123:2451). 막대 길이는 0~(95% 구간 위끝을 5%p로 올린 값) 범위 */
function TrendListPanel({ rows, unit, baseline }: PanelBodyProps) {
  const titleId = useId();
  const range = mobileRateRange(
    Math.max(0, ...rows.map((row) => row.interval?.upper ?? row.point.conversionRate ?? 0)),
  );
  const note = [
    baseline !== undefined && `기존 상품 평균 ${formatRate(baseline)}`,
    `막대는 0~${Math.round(range * 100)}% 범위`,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-2.5 rounded-md border border-line3 bg-surface px-3.5 py-4 xl:hidden"
    >
      <h3 id={titleId} className="text-panel text-fg">
        {UNIT_TEXT[unit].listTitle}
      </h3>
      <ul className="flex flex-col gap-2.5">
        {rows.map((row) => {
          const rate = row.point.conversionRate;
          return (
            <li key={row.point.period} className="flex flex-col gap-1">
              <div
                className={cx(
                  'flex items-start justify-between gap-2 text-body-sm whitespace-nowrap',
                  row.isSmall ? 'text-cap' : 'text-fg',
                )}
              >
                <span>{row.listLabel}</span>
                <span className="font-bold">
                  <TrendListValue row={row} />
                </span>
              </div>
              <div className="relative h-2 overflow-hidden rounded-[4px] bg-sunk2">
                {rate !== null && (
                  <div
                    className={cx(
                      'absolute inset-y-0 left-0 rounded-[4px]',
                      row.isSmall ? 'bg-chart-muted' : 'bg-chart-main',
                    )}
                    style={{ width: percentOf(Math.min(rate, range), range) }}
                  />
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-caption text-cap">{note}</p>
    </section>
  );
}

/** "32.3% · 23.8~42.2%", 소표본은 "17.6% · 표본 적음 17명"(지표 정의 5.1) */
function TrendListValue({ row }: { row: TrendRow }) {
  const rate = <RateText rate={row.point.conversionRate} />;
  if (row.isSmall) {
    return (
      <>
        {rate} · 표본 적음 {formatCount(row.point.uniqueViewers)}
      </>
    );
  }
  return (
    <>
      {rate}
      {row.interval && ` · ${formatIntervalRange(row.interval)}`}
    </>
  );
}
