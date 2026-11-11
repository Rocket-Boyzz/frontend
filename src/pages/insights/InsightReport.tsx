import { type CSSProperties, type ReactNode, useId } from 'react';
import { Button, Notice, SelectField } from '../../components/ui';
import { cx } from '../../components/ui/classNames';
import { trendRateAxis } from '../dashboard/chartScale';
import { SMALL_SAMPLE_MIN_VIEWERS } from '../dashboard/dashboardGroups';
import { JudgementPill } from '../dashboard/DashboardSummary';
import { formatRate } from '../dashboard/dashboardFormat';
import { toSeoulDate } from '../dashboard/dashboardPeriods';
import type { ProductMetrics, Ratio } from '../dashboard/dashboardTypes';
import { InsightFailureNotice, type InsightFailureNoticeProps } from './InsightFailureNotice';
import { EmphasizedText, ITEM_FALLBACK_MESSAGE } from './EmphasizedText';
import {
  type ChartKey,
  type ContentField,
  type InsightContent,
  isChartAllowed,
  readInsightContent,
} from './insightContent';
import { formatEvidence, formatGeneratedAt, passedCheckLabels } from './insightFormat';
import {
  compareBars,
  type InsightStat,
  priceCards,
  type RateBar,
  rateBarMax,
  sampleMeter,
  targetBars,
  weeklyTrend,
  type WeeklyTrendPoint,
} from './insightReportData';
import type { InsightHistoryItem, InsightResult } from './insightTypes';
import { useRetryWaitLink } from './useRetryWaitLink';

/*
 * SCR-023 AI 인사이트 리포트 완료(ROC-229, Figma v2 507:4691 · 모바일 512:4787).
 * 왼쪽 리포트 카드(머리 · 안내 · 6개 항목)와 오른쪽 근거 지표 칸(340px, xl에서 따라 내려옴). 모바일은 근거 지표 칸이 리포트 아래로 간다.
 * 항목 문장은 응답 그대로 쓰고 화면이 고치지 않는다. 강조 표기 **…**만 별표를 지우고 굵게 보인다(ROC-219).
 * 차트·카드 수치는 지표 응답(proposed 포함)에서 가져오고, 값이 없으면 그 차트·카드만 뺀다.
 * 차트는 insight.charts[항목]이 false가 아닐 때만 그린다(없는 이전 결과는 모두 그림). 못 읽은 항목은 그 자리만 대체 문구로 보인다.
 */

const REPORT_NOTICE =
  '서버 판정을 근거로 쓴 리포트입니다. 문장 속 수치는 모두 대시보드 데이터에서 가져왔고, AI는 수치를 계산하지 않습니다. 가상 구매 결과라 실제 구매보다 높게 나올 수 있습니다.';

/**
 * 하루 한 번 만들 수 있다(2026-11-05 회의). 오늘 만들 수 있는지는 서버가 정한다(생성 기록 목록의 canCreateToday, ROC-222).
 * 브라우저 시각으로 오늘 만든 기록이 있는지 따지지 않는다.
 */
export const CREATED_TODAY_HINT = '오늘 이미 만들었어요. 자정(00:00) 이후 다시 만들 수 있어요.';
const CAN_CREATE_HINT = '최신 데이터로 새 리포트를 만들 수 있어요. 하루에 한 번 만들 수 있어요.';

/** 생성 기록 고르기(ROC-229). 고른 기간의 기록만, 최신순 */
export interface InsightReportHistory {
  items: readonly InsightHistoryItem[];
  selectedId?: string;
  onSelect: (insightId: string) => void;
  /** 오늘 새로 만들 수 있는지(서버 응답, ROC-222). false면 새로 만들기와 실패 안내의 다시 시도를 함께 막는다. */
  canCreateToday: boolean;
}

function isToday(iso: string, now: Date): boolean {
  return toSeoulDate(iso) === toSeoulDate(now.toISOString());
}

/** "2026-10-26 09:12 생성 · 오늘"(Figma Insight/History Option 515:142) */
function historyLabel(item: InsightHistoryItem, now: Date): string {
  const label = `${formatGeneratedAt(item.generatedAt)} 생성`;
  return isToday(item.generatedAt, now) ? `${label} · 오늘` : label;
}

export interface InsightReportProps {
  result: InsightResult;
  /** 차트·가격 카드 값. 없으면 차트 없이 문장만 그린다. */
  metrics?: ProductMetrics;
  /** 테스트 가격(원). 가격 카드 보조 줄에 쓴다. */
  testPrice: number;
  onCreate: () => void;
  /** 소표본 경고(공통 Notice warn). 리포트 안내 아래에 둔다. */
  smallSampleNotice?: ReactNode;
  /**
   * 지난 리포트를 보이는 중 새로 만들기가 실패했을 때의 안내(ROC-63). 리포트 머리 바로 아래에만 둔다.
   * 다시 시도는 새로 만들기와 같은 하루 한 번 제한을 따른다.
   */
  failure?: Omit<InsightFailureNoticeProps, 'canRetry' | 'lead'>;
  /** 생성 기록. 없으면(연결 전) 기록 고르기·하루 한 번 안내 없이 새로 만들기만 둔다. */
  history?: InsightReportHistory;
  /** 기록 고르기의 "· 오늘" 표시 기준 시각. 테스트·상태 미리보기가 넘긴다. 버튼 잠금에는 쓰지 않는다. */
  now?: Date;
}

export function InsightReport({
  result,
  metrics,
  testPrice,
  onCreate,
  smallSampleNotice,
  failure,
  history,
  now: fixedNow,
}: InsightReportProps) {
  const titleId = useId();
  const retryWait = useRetryWaitLink(failure, history?.canCreateToday ?? true);
  const content = readInsightContent(result);
  const hasChart = (key: ChartKey) => metrics !== undefined && isChartAllowed(content.charts, key);
  const generatedAt = result.generatedAt && formatGeneratedAt(result.generatedAt);
  const trendLabel = metrics?.proposed?.judgements?.find((item) => item.key === 'trend')?.judgement
    .label;

  return (
    <div className="flex flex-col gap-3.5 xl:flex-row xl:items-start xl:gap-5">
      <section
        aria-labelledby={titleId}
        className="flex min-w-0 flex-col rounded-md border border-line3 bg-surface py-2 xl:flex-1"
      >
        <ReportHead
          titleId={titleId}
          history={history}
          now={fixedNow}
          onCreate={onCreate}
          traceId={result.traceId}
          {...retryWait.head}
        />
        {retryWait.failure && <FailureBlock failure={retryWait.failure} history={history} />}
        <div className="flex flex-col gap-2 px-4 pt-1 pb-2 xl:px-6">
          <Notice>{REPORT_NOTICE}</Notice>
          {smallSampleNotice}
        </div>
        <ReportSection number={1} title="관심도·가상 구매 반응" isFirst>
          <ReportText field={content.summary} />
          {metrics && hasChart('summary') && <CompareChart bars={compareBars(metrics)} />}
        </ReportSection>
        <ReportSection number={2} title="핵심 타깃">
          <ReportText field={content.target} />
          {metrics && hasChart('target') && <TargetChart bars={targetBars(metrics)} />}
        </ReportSection>
        <ReportSection number={3} title="가격 개선 방향">
          <ReportText field={content.improve} />
          {metrics && hasChart('improve') && (
            <PriceCards cards={priceCards(metrics.proposed?.pricePosition, testPrice)} />
          )}
        </ReportSection>
        <ReportSection number={4} title="위험 요인">
          <ReportText field={content.risk} />
          {metrics && hasChart('risk') && (
            <TrendChart metrics={metrics} judgementLabel={trendLabel} />
          )}
        </ReportSection>
        <ReportSection number={5} title="표본 한계">
          <ReportText field={content.limit} />
          {metrics && hasChart('limit') && <SampleMeter meter={sampleMeter(metrics)} />}
        </ReportSection>
        <ReportSection number={6} title="추가 검증 사항">
          <NextList field={content.next} />
        </ReportSection>
      </section>
      <EvidenceAside result={result} evidence={content.evidence} generatedAt={generatedAt} />
    </div>
  );
}

/**
 * 지난 리포트를 보이는 중 새로 만들기가 실패했을 때의 안내 자리(ROC-63). 머리 바로 아래에만 둔다.
 * 지난 리포트·기록 고르기·버튼은 그대로이고, 다른 기록을 불러오는 중·결과 조회 실패일 때도 같은 자리에서 유지한다.
 */
export function FailureBlock({
  failure,
  lead = 'overReport',
  history,
}: {
  failure: Omit<InsightFailureNoticeProps, 'canRetry' | 'lead'>;
  /** 앞말. 지난 리포트가 아래에 보이면 기본(overReport), 아직 안 보이면(불러오는 중·조회 실패) newReport */
  lead?: Extract<InsightFailureNoticeProps['lead'], 'newReport' | 'overReport'>;
  history?: InsightReportHistory;
}) {
  return (
    // 실패 안내(Figma 122:2965 구성). Figma에 이 상태의 프레임은 없다.
    <div className="flex flex-col gap-3 px-4 pt-1 pb-2 xl:px-6">
      <InsightFailureNotice {...failure} lead={lead} canRetry={history?.canCreateToday ?? true} />
    </div>
  );
}

/**
 * 리포트 머리(Figma 508:4647): 제목 → 생성 기록 고르기 + 새로 만들기 → 실행 ID. 모바일은 고르기 아래로 버튼 줄이 내려간다.
 * 고른 기록의 결과를 불러오지 못했을 때도 이 머리는 그대로 둔다(다른 기록을 고르거나 새로 만들 수 있게).
 */
export function ReportHead({
  titleId,
  history,
  now: fixedNow,
  onCreate,
  traceId,
  isRetryWaiting = false,
  sharedHintId,
}: {
  titleId: string;
  history?: InsightReportHistory;
  /** "· 오늘" 표시 기준 시각. 없으면 지금 시각 */
  now?: Date;
  onCreate: () => void;
  /** 고른 기록의 실행 ID. 결과를 못 불러왔으면 기록 목록의 값을 쓴다. */
  traceId?: string;
  /**
   * 새로 만들기가 실패한 지 30초가 안 돼 막는 중(ROC-64, useRetryWaitLink). 하루 한 번 제한은 이미 걸러진 값이다.
   * 막는 동안 자기 안내 자리는 비우고, 실패 안내의 "잠시 후 다시 시도해 주세요." 문장(sharedHintId)을 설명으로 쓴다.
   */
  isRetryWaiting?: boolean;
  /**
   * 머리와 실패 안내(안내 아래 다시 시도)가 같이 쓰는 안내 문장의 id(useRetryWaitLink). 한 번에 한 문장만 있다:
   * 대기 중이면 실패 안내의 대기 문장이, 하루 한 번 제한이면 이 머리의 제한 안내가 이 id를 가진다.
   */
  sharedHintId?: string;
}) {
  const ownHintId = useId();
  const hintId = sharedHintId ?? ownHintId;
  const now = fixedNow ?? new Date();
  // 서버가 오늘 더 만들 수 없다고 한 경우만 막는다. 기록이 오늘 것인지는 브라우저 시각으로 따지지 않는다(표시용 "· 오늘"만 쓴다).
  const isLocked = history ? !history.canCreateToday : false;
  const hint = isRetryWaiting
    ? undefined
    : history && (isLocked ? CREATED_TODAY_HINT : CAN_CREATE_HINT);
  return (
    <div className="flex flex-col gap-3 px-4 pt-4 pb-3 xl:px-6">
      <h3 id={titleId} className="text-h3 text-fg">
        AI 인사이트 리포트
      </h3>
      <div className="flex flex-wrap items-end gap-x-3 gap-y-2.5">
        {history && (
          <div className="w-full xl:w-75">
            {/* 네이티브 select(공통 SelectField). 펼친 목록은 브라우저 기본 모양이라 Figma 516:4908 메뉴와 다르다. */}
            <SelectField
              label="생성 기록"
              value={history.selectedId ?? ''}
              onChange={(event) => history.onSelect(event.target.value)}
            >
              {history.items.map((item) => (
                <option key={item.id} value={item.id}>
                  {historyLabel(item, now)}
                </option>
              ))}
            </SelectField>
          </div>
        )}
        <div className="flex w-full items-center gap-2.5 xl:w-auto xl:pb-1">
          <Button
            variant="primary"
            size="sm"
            className="shrink-0"
            disabled={isLocked || isRetryWaiting}
            aria-describedby={isRetryWaiting || hint ? hintId : undefined}
            onClick={onCreate}
          >
            새로 만들기
          </Button>
          {hint && (
            <p
              id={hintId}
              className="min-w-0 flex-1 text-body-sm break-keep text-sub xl:flex-none xl:whitespace-nowrap"
            >
              {hint}
            </p>
          )}
        </div>
      </div>
      {traceId && <p className="text-caption break-all text-cap">실행 ID {traceId}</p>}
    </div>
  );
}

/** 항목 머리(Figma Insight/Section Head 507:137): 번호 원 + 제목 */
function ReportSection({
  number,
  title,
  isFirst = false,
  children,
}: {
  number: number;
  title: string;
  isFirst?: boolean;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className={cx(
        'flex flex-col gap-3 px-4 py-4 xl:px-6 xl:py-5',
        !isFirst && 'border-t border-line',
      )}
    >
      <h4 id={titleId} className="flex items-center gap-2.5 text-panel text-fg">
        <span className="flex size-6.5 shrink-0 items-center justify-center rounded-full bg-tint text-body-sm-strong text-primary-ink">
          {number}
        </span>
        {title}
      </h4>
      <div className="flex flex-col gap-3 xl:pl-9">{children}</div>
    </section>
  );
}

/** 항목 문장. 못 읽은 항목은 대체 문구(Figma에 없어 본문 크기·보조 색)로 보인다. */
function ReportText({ field }: { field: ContentField<string> }) {
  if (!field.ok) return <ItemFallback />;
  return (
    <p className="text-body break-keep text-fg2">
      <EmphasizedText text={field.value} />
    </p>
  );
}

function ItemFallback() {
  return <p className="text-body break-keep text-sub">{ITEM_FALLBACK_MESSAGE}</p>;
}

/** 6. 추가 검증 사항 목록(Figma 509:4761). 문장 안 강조 표기를 굵게 보인다. */
function NextList({ field }: { field: InsightContent['next'] }) {
  if (!field.ok) return <ItemFallback />;
  return (
    <ul aria-label="추가 검증 사항" className="flex flex-col gap-2">
      {field.value.map((item, index) => (
        // 응답 문구가 겹칠 수 있어 순서와 함께 쓴다.
        <li
          key={`${index}-${item}`}
          className="flex items-start gap-2.5 rounded-md bg-sunk px-3 py-2.5"
        >
          {/* Figma 509:4763 빈 체크 상자. 확인 표시용 그림이라 조작하지 않는다. */}
          <span
            aria-hidden="true"
            className="size-4 shrink-0 rounded-bar border-emphasis border-cap"
          />
          <span className="min-w-0 flex-1 text-body break-keep text-fg2">
            <EmphasizedText text={item} />
          </span>
        </li>
      ))}
    </ul>
  );
}

/** 차트 상자(Figma 508:4665): 테두리 border/default, 안쪽 16·14, 간격 10 */
function ChartBox({
  title,
  foot,
  children,
}: {
  title: string;
  foot?: string;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <div
      role="group"
      aria-labelledby={titleId}
      className="flex flex-col gap-2.5 rounded-md border border-line px-4 py-3.5"
    >
      <p id={titleId} className="text-body-sm-strong text-sub">
        {title}
      </p>
      {children}
      {foot && <p className="text-caption break-keep text-cap">{foot}</p>}
    </div>
  );
}

function barEndText(max: number): string {
  return `막대 끝 = ${Math.round(max * 100)}%.`;
}

/** 1. 가상 구매 전환율 비교(Figma 508:4665). 이 상품은 point, 평균은 text/caption 색 */
function CompareChart({ bars }: { bars: RateBar[] }) {
  if (bars.length === 0) return null;
  const max = rateBarMax(bars.map((bar) => bar.rate));
  return (
    <ChartBox
      title="가상 구매 전환율 비교"
      foot={`${barEndText(max)} '다른 테스트 상품 평균'은 이 비교 영역에서만 보여 줍니다(다른 판정에는 쓰지 않음).`}
    >
      <RateBars bars={bars} max={max} restClassName="bg-chart-reference" />
    </ChartBox>
  );
}

/** 2. 고객군별 가상 구매 전환율(Figma 508:4694). 가장 높은 고객군은 chart-highlight, 나머지는 chart-main */
function TargetChart({ bars }: { bars: RateBar[] }) {
  if (bars.length === 0) return null;
  const max = rateBarMax(bars.map((bar) => bar.rate));
  return (
    <ChartBox title="고객군별 가상 구매 전환율" foot={barEndText(max)}>
      <RateBars bars={bars} max={max} restClassName="bg-chart-main" />
    </ChartBox>
  );
}

/** 막대 줄(Figma 509:4907): 이름 170px(모바일 92px) · 트랙 10px · 값. 첫 막대가 강조다. */
function RateBars({
  bars,
  max,
  restClassName,
}: {
  bars: RateBar[];
  max: number;
  restClassName: string;
}) {
  return (
    <ul className="flex flex-col gap-2">
      {bars.map((bar, index) => {
        const isLead = index === 0;
        return (
          <li key={bar.key} className="flex items-center gap-2.5">
            <span
              className={cx(
                'w-23 shrink-0 break-keep text-fg xl:w-42.5',
                isLead ? 'text-body-sm-strong' : 'text-body-sm',
              )}
            >
              {bar.label}
            </span>
            <span
              aria-hidden="true"
              className="relative h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-sunk2"
            >
              <span
                className={cx(
                  'absolute inset-y-0 left-0 rounded-full',
                  isLead ? 'bg-chart-highlight' : restClassName,
                )}
                style={{ width: `${Math.min(100, (bar.rate / max) * 100)}%` }}
              />
            </span>
            <span className="min-w-10 shrink-0 text-right text-body-sm-strong whitespace-nowrap text-fg">
              {formatRate(bar.rate)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** 3. 100g당 가격 카드(Figma KPI Card 30:78). 데스크톱 한 줄 3장, 모바일은 세로로 쌓는다. */
function PriceCards({ cards }: { cards: InsightStat[] }) {
  if (cards.length === 0) return null;
  return (
    <ul aria-label="가격 비교" className="flex flex-col gap-2.5 xl:flex-row">
      {cards.map((card) => (
        <li
          key={card.key}
          className="flex min-w-0 flex-col gap-0.5 rounded-md border border-line bg-surface p-4 whitespace-nowrap xl:flex-1"
        >
          <span className="text-caption text-cap">{card.label}</span>
          <span className="text-kpi text-fg">{card.value}</span>
          <span className="text-caption text-cap">{card.description}</span>
        </li>
      ))}
    </ul>
  );
}

/** 5. 표본 미터(Figma 509:4743): 연령대×성별 칸마다 한 칸, 조회자 30명 이상이면 채운다. */
function SampleMeter({ meter }: { meter: ReturnType<typeof sampleMeter> }) {
  if (!meter) return null;
  const caption = `${SMALL_SAMPLE_MIN_VIEWERS}명 이상 ${meter.passed}/${meter.total}칸`;
  return (
    <div className="flex flex-col gap-3">
      <div role="img" aria-label={`연령대×성별 고객군 ${caption}`} className="flex gap-1">
        {Array.from({ length: meter.total }, (_, index) => (
          <span
            key={index}
            className={cx(
              'h-3 min-w-0 flex-1 rounded-xs',
              index < meter.passed ? 'bg-chart-main' : 'border border-line bg-sunk',
            )}
          />
        ))}
      </div>
      <p aria-hidden="true" className="text-caption text-cap">
        {caption}
      </p>
    </div>
  );
}

/*
 * 4. 주별 가상 구매 전환율 선 차트(Figma 509:4708, 520×170 · 모바일 294×170).
 * 세로는 Figma px 그대로(축 끝 y 20 · 0% y 170), 가로는 눈금선 영역(데스크톱 왼쪽 44·오른쪽 20, 모바일 34·4) 안의 비율로 놓는다.
 * 점은 눈금선 영역 양 끝에서 안쪽으로 66/456만큼 들어간 곳부터 같은 간격이다(Figma 3주: 110·272·434).
 */
const TREND_PLOT_HEIGHT = 170;
const TREND_AXIS_TOP = 20;
const TREND_POINT_INSET = 66 / 456;
/** 95% 구간이 축 끝보다 높을 때 그리는 한계(대시보드 추이와 같은 축 끝의 115%) */
const TREND_INTERVAL_OVERFLOW = 1.15;

function trendX(fraction: number): string {
  return `calc(var(--plot-left) + (100% - var(--plot-left) - var(--plot-right)) * ${fraction})`;
}

function pointFraction(index: number, count: number): number {
  if (count === 1) return 0.5;
  return TREND_POINT_INSET + (index * (1 - 2 * TREND_POINT_INSET)) / (count - 1);
}

function TrendChart({
  metrics,
  judgementLabel,
}: {
  metrics: ProductMetrics;
  judgementLabel?: string;
}) {
  const trend = weeklyTrend(metrics);
  if (!trend) return null;
  const { points, baseline } = trend;
  const axis = trendRateAxis(Math.max(...points.map((point) => point.rate), baseline ?? 0));
  const limit = axis.max * TREND_INTERVAL_OVERFLOW;
  const y = (rate: Ratio) =>
    TREND_PLOT_HEIGHT - (Math.min(rate, limit) / axis.max) * (TREND_PLOT_HEIGHT - TREND_AXIS_TOP);
  const title = judgementLabel
    ? `주별 가상 구매 전환율 · ${judgementLabel}`
    : '주별 가상 구매 전환율';

  return (
    <ChartBox title={title} foot="연한 막대는 첫 주와 마지막 주의 95% 구간입니다.">
      <div
        aria-hidden="true"
        className="relative w-full max-w-130 [--axis-left:4px] [--plot-left:34px] [--plot-right:4px] xl:[--axis-left:12px] xl:[--plot-left:44px] xl:[--plot-right:20px]"
        style={{ height: TREND_PLOT_HEIGHT }}
      >
        {axis.ticks
          .filter((tick) => tick > 0)
          .map((tick) => (
            <div key={tick}>
              <span
                className="absolute right-(--plot-right) left-(--plot-left) h-px bg-line"
                style={{ top: y(tick) - 0.5 }}
              />
              <span
                className="absolute left-(--axis-left) text-caption text-cap"
                style={{ top: y(tick) - 11 }}
              >
                {Math.round(tick * 100)}%
              </span>
            </div>
          ))}
        {baseline !== undefined && (
          <>
            <span
              className="absolute right-(--plot-right) left-(--plot-left) h-[1.5px] bg-[repeating-linear-gradient(90deg,var(--color-cap)_0_5px,transparent_5px_9px)]"
              style={{ top: y(baseline) - 0.75 }}
            />
            <span
              className="absolute text-caption whitespace-nowrap text-sub"
              style={{ left: 'calc(var(--plot-left) + 4px)', top: y(baseline) + 4.5 }}
            >
              기존 평균 {formatRate(baseline)}
            </span>
          </>
        )}
        {points.map((point, index) => {
          if (!point.interval) return null;
          const top = y(point.interval.upper);
          return (
            <span
              key={`ci-${point.period}`}
              // 둥근 끝(선 두께 8의 절반)만큼 위아래로 늘린다(Figma stroke-linecap round).
              className="absolute w-2 -translate-x-1/2 rounded-full bg-chart-range"
              style={{
                left: trendX(pointFraction(index, points.length)),
                top: top - 4,
                height: y(point.interval.lower) - top + 8,
              }}
            />
          );
        })}
        <svg
          className="absolute top-0 left-(--plot-left) h-full overflow-visible"
          style={{ width: 'calc(100% - var(--plot-left) - var(--plot-right))' }}
          viewBox={`0 0 100 ${TREND_PLOT_HEIGHT}`}
          preserveAspectRatio="none"
        >
          {points.length > 1 && (
            <polyline
              className="stroke-chart-main"
              fill="none"
              strokeWidth={2.5}
              vectorEffect="non-scaling-stroke"
              points={points
                .map(
                  (point, index) => `${pointFraction(index, points.length) * 100},${y(point.rate)}`,
                )
                .join(' ')}
            />
          )}
        </svg>
        {points.map((point, index) => (
          <TrendPoint
            key={point.period}
            point={point}
            left={trendX(pointFraction(index, points.length))}
            top={y(point.rate)}
          />
        ))}
      </div>
      <table className="sr-only">
        <caption>주별 가상 구매 전환율</caption>
        <thead>
          <tr>
            <th scope="col">주</th>
            <th scope="col">가상 구매 전환율</th>
            <th scope="col">95% 구간</th>
          </tr>
        </thead>
        <tbody>
          {points.map((point) => (
            <tr key={point.period}>
              <th scope="row">{`${point.label} ${point.range}`}</th>
              <td>{formatRate(point.rate)}</td>
              <td>
                {point.interval
                  ? `${formatRate(point.interval.lower)} ~ ${formatRate(point.interval.upper)}`
                  : ''}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </ChartBox>
  );
}

/**
 * 점 하나와 값·주 이름. 95% 구간 막대가 있는 점은 값을 막대 오른쪽 위에, 나머지는 점 바로 위 가운데에 둔다(Figma 509:4729~4731).
 * 주 이름은 데스크톱 한 줄("1주차 10/05~11"), 모바일 두 줄이다(Figma 512:5194·512:5197).
 */
function TrendPoint({ point, left, top }: { point: WeeklyTrendPoint; left: string; top: number }) {
  const valueStyle: CSSProperties = point.interval
    ? { left: `calc(${left} + 4.5px)`, top: top - 22 }
    : { left, top: top - 28 };
  return (
    <>
      <span
        className="absolute size-3 -translate-1/2 rounded-full border-2 border-chart-main bg-surface"
        style={{ left, top }}
      />
      <span
        className={cx(
          'absolute text-body-sm-strong whitespace-nowrap text-fg',
          !point.interval && '-translate-x-1/2',
        )}
        style={valueStyle}
      >
        {formatRate(point.rate)}
      </span>
      <span
        className="absolute top-34.25 -translate-x-1/2 text-center text-caption whitespace-nowrap text-sub xl:top-36.75"
        style={{ left }}
      >
        <span className="block xl:inline">{point.label}</span>
        <span className="block xl:ml-1 xl:inline">{point.range}</span>
      </span>
    </>
  );
}

/** 근거 지표 칸(Figma 508:4646, Insight/Evidence Row 507:133). 데스크톱은 340px로 오른쪽에 두고 스크롤을 따라 내려온다. */
function EvidenceAside({
  result,
  evidence,
  generatedAt,
}: {
  result: InsightResult;
  evidence: InsightContent['evidence'];
  generatedAt: string | undefined;
}) {
  const titleId = useId();
  const checks = passedCheckLabels(result.checks);
  return (
    <aside
      aria-labelledby={titleId}
      className="flex flex-col gap-3.5 rounded-md border border-line3 bg-surface p-4 xl:sticky xl:top-6 xl:w-85 xl:shrink-0 xl:p-5"
    >
      <div className="flex flex-col gap-0.5">
        <h3 id={titleId} className="text-panel text-fg">
          근거 지표
        </h3>
        {result.checks.numbers === 'pass' && (
          <p className="text-caption break-keep text-sub">
            리포트 속 수치를 대시보드 집계와 대조해 모두 일치했습니다.
          </p>
        )}
      </div>
      {evidence.ok ? (
        <ul aria-label="근거 지표 목록" className="flex flex-col">
          {evidence.value.map((item, index) => {
            const { label, value } = formatEvidence(item);
            return (
              <li
                key={`${index}-${item.metric}`}
                className="flex min-h-10 items-center gap-2 border-b border-dashed border-line py-2 last:border-b-0"
              >
                <span aria-hidden="true" className="text-body-sm-strong text-ok">
                  ✓
                </span>
                <span className="min-w-0 flex-1 text-body break-keep text-fg">{label}</span>
                <span className="shrink-0 text-body-strong whitespace-nowrap text-fg">{value}</span>
              </li>
            );
          })}
        </ul>
      ) : (
        <ItemFallback />
      )}
      {checks.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <p className="text-caption text-sub">통과한 검사</p>
          <ul aria-label="통과한 검사" className="flex flex-wrap gap-1.5">
            {checks.map((label) => (
              <li key={label} className="flex">
                <JudgementPill judgement={{ tone: 'positive', label }} />
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="text-caption text-cap">
        {result.traceId && <p className="break-all">실행 ID {result.traceId}</p>}
        {generatedAt && <p>{generatedAt} 생성</p>}
      </div>
    </aside>
  );
}
