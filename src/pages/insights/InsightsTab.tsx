import { type LoadError, LoadErrorNotice } from '../../components/shop/LoadErrorNotice';
import { Skeleton, SkeletonGroup } from '../../components/ui';
import {
  DashboardProductBar,
  DashboardProductBarSkeleton,
  NoListedProducts,
} from '../dashboard/DashboardProductBar';
import { Takeaway } from '../dashboard/DashboardSummary';
import { hasCollectedData, isSmallSample } from '../dashboard/dashboardGroups';
import { isPartialPeriod } from '../dashboard/dashboardPeriods';
import { DASHBOARD_LOAD_ERROR_MESSAGE } from '../dashboard/DemandDashboard';
import type { CompanyProduct, DashboardPeriod, ProductMetrics } from '../dashboard/dashboardTypes';
import { InsightReportPanel } from './InsightReportPanel';
import type { InsightPanelState } from './insightTypes';
import { JudgementCards } from './JudgementCards';

export interface InsightsTabProps {
  products: readonly CompanyProduct[];
  selectedProductId: string | undefined;
  onProductChange: (productId: string) => void;
  periods: readonly DashboardPeriod[];
  selectedPeriodId: string;
  onPeriodChange: (periodId: string) => void;
  /** 한 줄 요약·서버 판정 카드·리포트 머리 값을 가져오는 지표 응답(BE-API §10 + ADR-029 제안 필드) */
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
}

/**
 * SCR-023 AI 인사이트 탭(ROC-61, Figma 119:2023·122:2797·122:2965). 대시보드와 같은 상품·기간 선택(추이 단위 없음),
 * 한 줄 요약, 서버 판정 카드를 먼저 보이고 그 아래에 AI 인사이트 리포트 칸을 둔다.
 * 모바일 프레임이 없어 대시보드 모바일(123:2363)의 상품 요약·카드 배치를 따른다.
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
    <div className="flex flex-col gap-5">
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
          <>
            {metrics.proposed?.summary && <Takeaway segments={metrics.proposed.summary} />}
            {judgements.length > 0 && <JudgementCards judgements={judgements} />}
            <InsightReportPanel
              state={props.insight}
              reportMeta={{
                productName: product.name,
                range: metrics.range,
                uniqueViewers: metrics.core.uniqueViewers,
                price: product.price,
              }}
              onCreate={props.onCreateInsight}
              onRetry={props.onRetryInsight}
              hasJudgements={judgements.length > 0}
              hasCollectedData={hasCollectedData(metrics.core)}
              isPartialPeriod={isPartialPeriod(metrics.collection.listedAt, metrics.range)}
              // 고유 조회자 0명은 소표본이 아니라 데이터 없음이다(아래 hasCollectedData가 먼저).
              isSmallSample={hasCollectedData(metrics.core) && isSmallSample(metrics.core)}
            />
          </>
        )
      )}
    </div>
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

/** 한 줄 요약·판정 카드 5장·리포트 칸 자리. Figma에 AI 인사이트 불러오는 중 프레임이 없어 대시보드 자리표시(200:4267) 모양을 따랐다. */
function InsightsBodySkeleton() {
  return (
    <>
      <Skeleton className="h-3.5 w-full" />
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
