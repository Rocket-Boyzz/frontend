import { type LoadError, LoadErrorNotice } from '../../components/shop/LoadErrorNotice';
import { Skeleton, SkeletonGroup } from '../../components/ui';
import {
  DashboardProductBar,
  DashboardProductBarSkeleton,
  NoListedProducts,
} from '../dashboard/DashboardProductBar';
import { hasCollectedData, isSmallSample } from '../dashboard/dashboardGroups';
import { DASHBOARD_LOAD_ERROR_MESSAGE } from '../dashboard/DemandDashboard';
import type {
  CompanyProduct,
  DashboardPeriod,
  ProductMetrics,
  ServerJudgement,
} from '../dashboard/dashboardTypes';
import { InsightHero } from './InsightHero';
import { conclusionOf } from './insightContent';
import { InsightReportPanel } from './InsightReportPanel';
import type { InsightPanelState } from './insightTypes';
import { type HistoryForPanel, insightViewOf, resolveInsightPanelState } from './insightView';
import { JudgementCards } from './JudgementCards';

export interface InsightsTabProps {
  products: readonly CompanyProduct[];
  selectedProductId: string | undefined;
  onProductChange: (productId: string) => void;
  periods: readonly DashboardPeriod[];
  selectedPeriodId: string;
  onPeriodChange: (periodId: string) => void;
  /** 서버 판정 카드·리포트 머리 값을 가져오는 지표 응답(BE-API §10 + ADR-029 제안 필드) */
  metrics: ProductMetrics | undefined;
  /** 상품 목록을 처음 불러오는 중 */
  isLoading?: boolean;
  /** 조건을 바꿔 지표를 다시 불러오는 중. 상품·기간 선택은 그대로 둔다(NFR-012). */
  isMetricsLoading?: boolean;
  error?: LoadError;
  onRetry?: () => void;
  /** 리포트 칸 상태 */
  insight: InsightPanelState;
  onCreateInsight: () => void;
  onRetryInsight: () => void;
  /** 실패한 지 30초가 안 돼 생성 버튼(다시 시도·지난 리포트 머리의 새로 만들기)을 막는 중(ROC-64) */
  isRetryWaiting?: boolean;
  /**
   * 고른 상품·기간의 생성 기록(ROC-229, useInsightHistory). 요청 전이면 최신 기록의 결과를 보인다.
   * 없으면(연결 전) 작업 상태만 그린다.
   */
  history?: HistoryForPanel & {
    /** 서버가 정한 오늘 생성 가능 여부(ROC-222). 아직 모르거나 목록을 못 불러왔으면 true */
    canCreateToday: boolean;
    select: (insightId: string) => void;
    reload: () => void;
    retrySelected: () => void;
  };
  /** 기록 고르기의 "· 오늘" 표시 기준 시각. 테스트·상태 미리보기가 넘기고, 없으면 지금 시각이다. 하루 한 번 만들기 잠금에는 쓰지 않는다(서버 응답, ROC-222). */
  now?: Date;
}

/**
 * SCR-023 AI 인사이트 탭(ROC-61, ROC-229 Figma v2 507:4691·511:4702·511:4970·모바일 512:4787).
 * 대시보드와 같은 상품·기간 선택(추이 단위 없음) → (완료면) 한 줄 결론 카드 → 서버 판정 카드 → AI 인사이트 리포트 칸.
 * 데이터 없음이면 판정 카드를 그리지 않는다(Figma 511:4970).
 */
export function InsightsTab(props: InsightsTabProps) {
  const { products, selectedProductId, metrics, isLoading, isMetricsLoading, error, onRetry } =
    props;

  if (isLoading) {
    return (
      <SkeletonGroup label="AI 인사이트를 불러오는 중" className="flex flex-col gap-5">
        <DashboardProductBarSkeleton hasUnit={false} />
        <InsightsBodySkeleton />
      </SkeletonGroup>
    );
  }

  // 상품 목록 조회가 실패해도 목록은 비어 있으므로, "상품 없음"보다 오류를 먼저 본다.
  if (products.length === 0) {
    return error ? <MetricsLoadError error={error} onRetry={onRetry} /> : <NoListedProducts />;
  }

  const product = products.find((item) => item.id === selectedProductId) ?? products[0];
  const judgements = metrics?.proposed?.judgements ?? [];

  return (
    <div className="flex flex-col gap-3.5 xl:gap-5">
      <DashboardProductBar
        product={product}
        products={products}
        onProductChange={props.onProductChange}
        periods={props.periods}
        selectedPeriodId={props.selectedPeriodId}
        onPeriodChange={props.onPeriodChange}
      />
      {isMetricsLoading ? (
        <SkeletonGroup label="판정을 불러오는 중" className="flex flex-col gap-5">
          <InsightsBodySkeleton />
        </SkeletonGroup>
      ) : error ? (
        <MetricsLoadError error={error} onRetry={onRetry} />
      ) : (
        metrics && (
          <InsightsBody
            {...props}
            metrics={metrics}
            judgements={judgements}
            testPrice={product.price}
          />
        )
      )}
    </div>
  );
}

/** 결론 카드 · 판정 카드 · 리포트 칸. 칸 상태(완료·데이터 없음)에 따라 위 카드 표시가 달라진다. */
function InsightsBody({
  metrics,
  judgements,
  testPrice,
  insight,
  onCreateInsight,
  onRetryInsight,
  isRetryWaiting,
  history,
  now,
}: Pick<
  InsightsTabProps,
  'insight' | 'onCreateInsight' | 'onRetryInsight' | 'isRetryWaiting' | 'history' | 'now'
> & {
  metrics: ProductMetrics;
  judgements: readonly ServerJudgement[];
  testPrice: number;
}) {
  const hasData = hasCollectedData(metrics.core);
  const state = resolveInsightPanelState(insight, history, hasData);
  const view = insightViewOf(state, hasData);
  const showsJudgements = judgements.length > 0 && view.kind !== 'noData';
  return (
    <>
      {view.kind === 'report' && (
        <InsightHero conclusion={conclusionOf(view.result)} metrics={metrics} />
      )}
      {showsJudgements && <JudgementCards judgements={judgements} />}
      <InsightReportPanel
        state={state}
        history={
          history && {
            items: history.items,
            selectedId: history.selectedId,
            onSelect: history.select,
            canCreateToday: history.canCreateToday,
          }
        }
        onReloadHistory={history?.reload}
        onRetryHistoryDetail={history?.retrySelected}
        now={now}
        reportMeta={{ uniqueViewers: metrics.core.uniqueViewers, price: testPrice }}
        metrics={metrics}
        onCreate={onCreateInsight}
        onRetry={onRetryInsight}
        isRetryWaiting={isRetryWaiting}
        hasJudgements={showsJudgements}
        hasCollectedData={hasData}
        // 고유 조회자 0명은 소표본이 아니라 데이터 없음이다(hasCollectedData가 먼저).
        isSmallSample={hasData && isSmallSample(metrics.core)}
      />
    </>
  );
}

/** 상품 목록·지표 조회 실패(대시보드와 같은 문구) */
function MetricsLoadError({ error, onRetry }: { error: LoadError; onRetry?: () => void }) {
  return (
    <LoadErrorNotice
      error={{ ...error, message: error.message || DASHBOARD_LOAD_ERROR_MESSAGE }}
      onRetry={onRetry}
    />
  );
}

/** 판정 카드 5장·리포트 칸 자리. Figma에 AI 인사이트 불러오는 중 프레임이 없어 대시보드 자리표시(200:4267) 모양을 따랐다. */
function InsightsBodySkeleton() {
  return (
    <>
      <div className="grid grid-cols-2 gap-2.5 xl:flex xl:gap-3">
        {Array.from({ length: 5 }, (_, index) => (
          <div
            key={index}
            className="flex min-w-0 flex-col gap-2 rounded-md border border-line3 bg-surface p-4 xl:flex-1"
          >
            <Skeleton className="h-3 w-1/2" />
            <Skeleton className="h-4 w-14" />
            <Skeleton className="h-3 w-full" />
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-3 rounded-md border border-line3 bg-surface px-3.5 py-4 xl:p-5">
        <div className="flex items-center justify-between">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-9 w-24" />
        </div>
        <Skeleton className="h-3 w-full xl:w-3/5" />
      </div>
    </>
  );
}
