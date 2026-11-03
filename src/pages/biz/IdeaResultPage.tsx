import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { Button, Notice } from '../../components/ui';
import { cx } from '../../components/ui/classNames';
import { CreateFlowHeader } from './CreateFlowHeader';
import { type CreateRoute, IDEA_ROUTE_STEPS } from './createFlow';
import {
  categoryPathText,
  genderLabel,
  priceKpi,
  trendCondition,
  trendNotice,
} from './ideaAnalysisText';
import type { GroupTrendPoint, IdeaAnalysisResult, KeywordTrend } from './ideaAnalysisTypes';

const SCREEN_ID = 'SCR-018';
const RESULT_STEP_INDEX = 1;
const RATIO_MAX = 100;

export interface IdeaResultPageProps {
  result: IdeaAnalysisResult;
  onRouteChange?: (route: CreateRoute) => void;
  /** "← 입력 수정": SCR-017로 돌아간다(입력 유지). */
  onEditInput: () => void;
  /** "이 정보로 상품 페이지 만들기": SCR-019로 간다(분류·키워드를 채움). */
  onContinue: () => void;
  /** 조회 실패 키워드 다시 조회. 없으면 버튼을 두지 않는다. */
  onRetryKeyword?: (keyword: string) => void;
  /** 다시 조회 중인 키워드. */
  retryingKeywords?: ReadonlySet<string>;
}

function clampRatio(ratio: number): number {
  return Math.min(RATIO_MAX, Math.max(0, ratio));
}

/** "2026-08-24" → "8월 24일 주". */
function weekLabel(period: string): string {
  const [, month, day] = period.split('-').map(Number);
  return `${month}월 ${day}일 주`;
}

/** Figma KPI Card(30:78). */
function KpiCard({
  label,
  value,
  description,
}: {
  label: string;
  value: string;
  description: ReactNode;
}) {
  const labelId = useId();
  return (
    <div
      role="group"
      aria-labelledby={labelId}
      className="flex min-w-0 flex-col gap-0.5 rounded-md border border-line bg-surface p-4 xl:flex-1"
    >
      <p id={labelId} className="text-caption text-cap">
        {label}
      </p>
      <p className="text-kpi text-fg">{value}</p>
      <p className="text-caption text-cap">{description}</p>
    </div>
  );
}

/** 주별 상대 클릭 추이 막대(Figma spark 172:3258). 높이는 상대 지수(최댓값 100)의 비율이다. */
function WeeklyBars({ points }: { points: Extract<KeywordTrend, { status: 'ok' }>['weekly'] }) {
  const baseId = useId();
  return (
    <ol className="flex h-16 w-full items-end gap-1">
      {points.map((point) => {
        const labelId = `${baseId}-${point.period}`;
        return (
          <li key={point.period} aria-labelledby={labelId} className="flex h-full flex-1 items-end">
            <span id={labelId} className="sr-only">
              {weekLabel(point.period)}
            </span>
            <span className="sr-only">{point.ratio}</span>
            <span
              aria-hidden="true"
              className="w-full rounded-hair bg-primary"
              style={{ height: `${clampRatio(point.ratio)}%` }}
            />
          </li>
        );
      })}
    </ol>
  );
}

/** 성별·연령별 상대 관심도 가로 막대(Figma hbar 172:3268). */
function GroupBars({
  points,
  labelOf = (group) => group,
}: {
  points: readonly GroupTrendPoint[];
  labelOf?: (group: string) => string;
}) {
  const baseId = useId();
  return (
    <ul className="flex flex-col gap-2.5">
      {points.map((point) => {
        const labelId = `${baseId}-${point.group}`;
        return (
          <li key={point.group} aria-labelledby={labelId} className="flex items-center gap-2">
            <span id={labelId} className="w-14 shrink-0 text-caption text-sub">
              {labelOf(point.group)}
            </span>
            <span
              aria-hidden="true"
              className="relative h-2 min-w-0 flex-1 overflow-hidden rounded-bar bg-sunk2"
            >
              <span
                className="absolute inset-y-0 left-0 rounded-bar bg-primary"
                style={{ width: `${clampRatio(point.ratio)}%` }}
              />
            </span>
            <span className="min-w-4 text-body-sm-strong text-fg">{point.ratio}</span>
          </li>
        );
      })}
    </ul>
  );
}

const CHART_HEADING = 'text-body-sm-strong text-fg2';

/**
 * 키워드 하나의 결과. 키워드마다 따로 보이고 합친 점수를 만들지 않는다(AIR-014).
 * 조회 실패·데이터 없음은 수치를 만들지 않고 상태만 보인다(AC-04·AIR-013, 172:3473).
 */
function KeywordTrendCard({
  trend,
  isCollapsible,
  onRetry,
  isRetrying = false,
}: {
  trend: KeywordTrend;
  /** 모바일에서 접어 두는 카드(172:3608). 데스크톱은 늘 펼친다. */
  isCollapsible: boolean;
  onRetry?: () => void;
  isRetrying?: boolean;
}) {
  const [isExpanded, setIsExpanded] = useState(!isCollapsible);
  const titleRef = useRef<HTMLHeadingElement>(null);
  // 펼침 버튼이 사라지므로 펼친 뒤 카드 제목으로 포커스를 옮긴다.
  const shouldFocusTitleRef = useRef(false);
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const bodyId = `${baseId}-body`;
  const title = `키워드 “${trend.keyword}”`;

  useEffect(() => {
    if (!isExpanded || !shouldFocusTitleRef.current) return;
    shouldFocusTitleRef.current = false;
    titleRef.current?.focus();
  }, [isExpanded]);

  if (trend.status !== 'ok') {
    const isFailed = trend.status === 'failed';
    // 데이터 없음은 Figma에 없는 상태라 조회 실패(172:3473)와 같은 모양에 다른 문구를 쓴다.
    return (
      <section
        aria-labelledby={titleId}
        className="flex flex-col items-center justify-center gap-2.5 rounded-md bg-sunk p-4 text-center"
      >
        <h3 className="text-panel text-fg2">
          <span id={titleId}>{title}</span> · {isFailed ? '조회 실패' : '데이터 없음'}
        </h3>
        {!isFailed && (
          <p className="text-caption text-cap">
            이 기간에는 네이버 쇼핑 인사이트 자료가 없어요. 수치를 만들지 않았어요.
          </p>
        )}
        {isFailed && onRetry && (
          <Button
            size="sm"
            onClick={onRetry}
            disabled={isRetrying}
            aria-busy={isRetrying || undefined}
          >
            {isRetrying ? '다시 조회 중…' : '이 키워드 다시 조회'}
          </Button>
        )}
      </section>
    );
  }

  function handleExpand() {
    shouldFocusTitleRef.current = true;
    setIsExpanded(true);
  }

  return (
    <section
      aria-labelledby={titleId}
      className={cx(
        'flex flex-col gap-2.5 rounded-md border border-line3 bg-surface p-4',
        !isExpanded && 'max-xl:px-4 max-xl:py-3.5',
      )}
    >
      {!isExpanded && (
        <button
          type="button"
          aria-expanded={false}
          aria-controls={bodyId}
          onClick={handleExpand}
          className="self-start rounded-xs text-left text-body-sm-strong text-fg2 xl:hidden"
        >
          {title} 펼쳐 보기<span aria-hidden="true"> ▾</span>
        </button>
      )}
      <div id={bodyId} className={cx('flex flex-col gap-2.5', !isExpanded && 'max-xl:hidden')}>
        <h3 id={titleId} ref={titleRef} tabIndex={-1} className="text-panel text-fg outline-none">
          {title}
        </h3>
        <p className="text-caption text-cap">{trendCondition(trend)}</p>
        <h4 className={CHART_HEADING}>주별 상대 클릭 추이</h4>
        <WeeklyBars points={trend.weekly} />
        <h4 className={CHART_HEADING}>성별 상대 관심도</h4>
        <GroupBars points={trend.gender} labelOf={genderLabel} />
        <h4 className={CHART_HEADING}>연령별 상대 관심도</h4>
        <GroupBars points={trend.age} />
      </div>
    </section>
  );
}

/**
 * SCR-018 아이디어 사전 분석 결과. Figma 172:3147 기본 · 172:3362 일부 결과 없음 · 172:3535 모바일 390.
 * 분석 요약(입력 소개·분류) → 가격 참고 → 키워드별 외부 관심도 → 다음 단계(입력 수정·상품 작성).
 * 참고 가격은 최종 가격이 아니고, 트렌드는 상대 클릭 지수다(판매량·구매자 비율 아님, ADR-017).
 */
export function IdeaResultPage({
  result,
  onRouteChange,
  onEditInput,
  onContinue,
  onRetryKeyword,
  retryingKeywords,
}: IdeaResultPageProps) {
  const baseId = useId();
  const summaryHeadingId = `${baseId}-summary`;
  const keywordHeadingId = `${baseId}-keywords`;
  const nextHeadingId = `${baseId}-next`;
  const price = priceKpi(result.priceStats);
  const notice = trendNotice(result.trends);
  const firstOkKeyword = result.trends.find((trend) => trend.status === 'ok')?.keyword;
  const panel = 'xl:rounded-md xl:border xl:border-line3 xl:bg-surface xl:p-5';

  return (
    <main
      data-screen-id={SCREEN_ID}
      className="mx-auto flex w-full max-w-360 flex-col gap-3.5 px-4 pt-4 pb-6 xl:gap-5 xl:px-36 xl:pt-8 xl:pb-12"
    >
      {/* 모바일(172:3535)은 상단 링크·도우미 제목·탭·단계 없이 결과 제목부터 시작한다. */}
      <CreateFlowHeader
        route="idea"
        onRouteChange={onRouteChange}
        steps={IDEA_ROUTE_STEPS}
        currentStepIndex={RESULT_STEP_INDEX}
      />

      <section
        aria-labelledby={summaryHeadingId}
        className={cx('flex flex-col gap-3.5 xl:gap-3', panel)}
      >
        <div className="flex flex-col gap-3.5 xl:flex-row xl:items-center xl:justify-between xl:gap-4">
          <h2 id={summaryHeadingId} className="text-h2 text-fg">
            1차 분석 결과<span className="max-xl:hidden"> · “{result.oneLiner}”</span>
          </h2>
          <p className="text-caption text-cap">
            <span className="xl:hidden">
              “{result.oneLiner}” · {result.traceId}
            </span>
            <span className="max-xl:hidden">실행 ID {result.traceId}</span>
          </p>
        </div>
        <div className="flex flex-col gap-2.5 xl:flex-row xl:gap-3">
          <KpiCard
            label="분류"
            value={result.category.path.at(-1) ?? ''}
            description={categoryPathText(result.category.path)}
          />
          <KpiCard
            label={price.label}
            value={price.value}
            description={
              <>
                <span className="xl:hidden">{price.shortDescription}</span>
                <span className="max-xl:hidden">{price.description}</span>
              </>
            }
          />
        </div>
        <p className="text-caption text-cap max-xl:hidden">
          가격 참고 정보는 같은 소분류 기존 상품의 판매가로 계산해요. 최종 테스트 가격은 기업이
          정해요.
        </p>
      </section>

      <section
        aria-labelledby={keywordHeadingId}
        className={cx('flex flex-col gap-3.5 xl:gap-3', panel)}
      >
        <h2 id={keywordHeadingId} className="text-body-strong text-fg xl:text-panel">
          키워드별 외부 관심도<span className="xl:hidden"> (상대 지수, 판매량 아님)</span>
        </h2>
        <p className="text-body-sm text-sub max-xl:hidden">
          네이버 쇼핑 인사이트의 상대 클릭 지수(최댓값 100)예요. 실제 클릭 수·구매자 비율·판매량이
          아니며, 장보기에서 모이는 가상 쇼핑 반응과 다른 자료예요. 키워드별로 따로 보여 드려요.
        </p>
        {notice && <Notice tone="warn">{notice}</Notice>}
        <div className="flex flex-col gap-3.5 xl:grid xl:grid-cols-2 xl:gap-4">
          {result.trends.map((trend) => (
            <KeywordTrendCard
              key={trend.keyword}
              trend={trend}
              isCollapsible={trend.status === 'ok' && trend.keyword !== firstOkKeyword}
              onRetry={onRetryKeyword && (() => onRetryKeyword(trend.keyword))}
              isRetrying={retryingKeywords?.has(trend.keyword)}
            />
          ))}
        </div>
      </section>

      <section aria-labelledby={nextHeadingId} className={cx('flex flex-col gap-2.5', panel)}>
        <h2 id={nextHeadingId} className="text-panel text-fg max-xl:sr-only">
          다음 단계를 선택해 주세요
        </h2>
        <p className="text-body-sm text-sub max-xl:hidden">
          한 줄 소개를 고쳐 다시 분석하거나, 이 정보로 상품 페이지를 만들 수 있어요.
        </p>
        {/* 모바일(172:3535)은 상품 페이지 만들기가 위, 입력 수정이 아래다. */}
        <div className="flex flex-col-reverse gap-3.5 xl:flex-row xl:gap-2">
          <Button onClick={onEditInput}>
            <span>
              <span aria-hidden="true">← </span>입력 수정
            </span>
          </Button>
          <Button variant="point" onClick={onContinue}>
            <span>
              이 정보로 상품 페이지 만들기<span aria-hidden="true"> →</span>
            </span>
          </Button>
        </div>
      </section>
    </main>
  );
}
