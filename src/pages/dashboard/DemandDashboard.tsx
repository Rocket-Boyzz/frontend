import type { ReactNode } from 'react';
import { type LoadError, LoadErrorNotice } from '../../components/shop/LoadErrorNotice';
import { formatPrice } from '../../components/shop/formatPrice';
import { Skeleton, SkeletonGroup } from '../../components/ui';
import { cx } from '../../components/ui/classNames';
import { CoreFunnelPanel, HintForAssistiveTech, IMPRESSION_BASIS_HINT } from './CoreFunnelPanel';
import { CollectionBasisCaption, NoCollectedData, SampleHeldNotice } from './DashboardSampleState';
import { hasCollectedData, isSmallSample } from './dashboardGroups';
import { DEFAULT_PERIOD_ID, formatCollectionSpan } from './dashboardPeriods';
import {
  DashboardProductBar,
  DashboardProductBarSkeleton,
  NoListedProducts,
  PERIOD_SELECT_ID,
} from './DashboardProductBar';
import { JudgementPill } from './DashboardSummary';
import { PricePositionPanel } from './PricePositionPanel';
import { PriceSurveyPanel } from './PriceSurveyPanel';
import { ProductComparisonPanel } from './ProductComparisonPanel';
import { RateText } from './RateText';
import { Responsive } from './Responsive';
import { SegmentPanels } from './SegmentPanels';
import { TrendPanel } from './TrendPanel';
import {
  compareLabel,
  compareShortLabel,
  deltaTone,
  formatCount,
  formatCountDelta,
  formatInterval,
  formatIntervalShort,
  formatPointDelta,
  formatRate,
  formatRatioTimes,
  formatSignedPercent,
  formatPriceRange,
  formatPriceRangeShort,
  PRODUCT_STATUS_LABEL,
} from './dashboardFormat';
import type { CompanyProduct, DashboardPeriod, ProductMetrics, TrendUnit } from './dashboardTypes';

export const DASHBOARD_LOAD_ERROR_MESSAGE =
  '대시보드를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';

export interface DemandDashboardProps {
  /** 이 기업의 상품(BE-API §7). 비었으면 빈 상태를 보인다. */
  products: readonly CompanyProduct[];
  selectedProductId: string | undefined;
  onProductChange: (productId: string) => void;
  periods: readonly DashboardPeriod[];
  selectedPeriodId: string;
  onPeriodChange: (periodId: string) => void;
  unit: TrendUnit;
  onUnitChange: (unit: TrendUnit) => void;
  /** 지표 응답(BE-API §10, 실제 API). proposed(서버 판정 묶음, backend ROC-138)는 블록마다 비어 있을 수 있다. */
  metrics: ProductMetrics | undefined;
  /** 상품 목록을 처음 불러오는 중. 화면 전체를 자리표시로 그린다(Figma 200:4267). */
  isLoading?: boolean;
  /**
   * 지표만 불러오는 중(조건을 바꿔 다시 조회할 때 포함). 상품 요약·조건 선택은 그대로 두고
   * 지표 카드 자리만 자리표시로 바꾼다. 방금 조작한 선택 칸·칩과 포커스가 사라지지 않게 한다(NFR-012).
   */
  isMetricsLoading?: boolean;
  /** 지표 조회 실패. 값이 있으면 오류 상태다. */
  error?: LoadError;
  onRetry?: () => void;
}

/**
 * SCR-023 수요 검증 대시보드 상단과 핵심 지표(ROC-53). 값은 실제 상품 목록(ROC-54)·지표 API(ROC-58) 응답이다.
 * 상품 요약·상품/기간/추이 단위 선택·핵심 지표 카드까지 그린다.
 * 추이 차트·고객군(ROC-55)은 카드 아래에 이어 붙인다. 수집 데이터가 없으면 카드 대신 안내를,
 * 표본이 30명 미만이면 카드 위에 판정 보류 안내를 그린다(ROC-57).
 */
export function DemandDashboard(props: DemandDashboardProps) {
  const { products, selectedProductId, isLoading, isMetricsLoading, error, onRetry, metrics } =
    props;

  if (isLoading) return <DashboardSkeleton />;

  // 상품 목록 조회가 실패해도 목록은 비어 있으므로, "상품 없음"보다 오류를 먼저 본다.
  if (products.length === 0) {
    return error ? (
      <LoadErrorNotice
        error={{ ...error, message: error.message || DASHBOARD_LOAD_ERROR_MESSAGE }}
        onRetry={onRetry}
      />
    ) : (
      <NoListedProducts />
    );
  }

  const product = products.find((item) => item.id === selectedProductId) ?? products[0];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <DashboardProductBar {...props} product={product} />
        {isMetricsLoading ? (
          <CollectionBasisSkeleton />
        ) : (
          !error && metrics && <CollectionBasisCaption collection={metrics.collection} />
        )}
      </div>
      {isMetricsLoading ? (
        <MetricsSkeleton />
      ) : error ? (
        <LoadErrorNotice
          error={{ ...error, message: error.message || DASHBOARD_LOAD_ERROR_MESSAGE }}
          onRetry={onRetry}
        />
      ) : (
        metrics &&
        (hasCollectedData(metrics.core) ? (
          <>
            {isSmallSample(metrics.core) && (
              <SampleHeldNotice uniqueViewers={metrics.core.uniqueViewers} />
            )}
            <MetricCards metrics={metrics} unit={props.unit} />
            <TrendPanel metrics={metrics} unit={props.unit} />
            <div className="flex flex-col gap-5 xl:grid xl:grid-cols-2 xl:gap-4">
              <CoreFunnelPanel metrics={metrics} />
              <ProductComparisonPanel metrics={metrics} />
            </div>
            <SegmentPanels metrics={metrics} />
            <div className="flex flex-col gap-5 xl:grid xl:grid-cols-2 xl:gap-4">
              <PricePositionPanel metrics={metrics} />
              <PriceSurveyPanel metrics={metrics} testPrice={product.price} />
            </div>
          </>
        ) : (
          <NoCollectedData
            statusLabel={PRODUCT_STATUS_LABEL[product.status]}
            listedAt={metrics.collection.listedAt}
            range={metrics.range}
            onShowAllPeriods={() => {
              props.onPeriodChange(DEFAULT_PERIOD_ID);
              // 누른 버튼이 들어 있는 안내 박스가 사라지므로 포커스가 body로 가지 않게 기간 선택으로 옮긴다.
              document.getElementById(PERIOD_SELECT_ID)?.focus();
            }}
          />
        ))
      )}
    </div>
  );
}

const DELTA_CLASS = { up: 'text-ok', down: 'text-err', flat: 'text-cap' } as const;

interface MetricCardDef {
  key: string;
  label: string;
  shortLabel?: string;
  /**
   * 레이블 길이가 응답(소분류 이름)에 따라 달라 넘치면 줄바꿈한다. 나머지 고정 문구는 데스크톱에서 한 줄로 둔다:
   * Figma 레이블 폭 148 안에 한 줄로 들어가야 해서, 브라우저 반올림으로 두 줄이 되면 카드 6장이 함께 높아진다.
   */
  isLabelWrappable?: boolean;
  /**
   * 보조 줄(line1)을 데스크톱에서 한 줄로 고정한다(ROC-182). 표본 문구 "표본 판정 가능 (100명 이상)"은 웹폰트(Noto Sans KR)로 약 137px이지만
   * 웹폰트를 받기 전 대체 글꼴(맑은 고딕)로는 약 148.4px라 내용 폭 148을 넘어 두 줄이 되고 카드 6장이 함께 높아진다.
   * 넘치는 폭은 안쪽 여백(16) 안에 그려진다. 다른 카드 보조 줄은 길이가 응답에 따라 달라 줄바꿈을 둔다.
   * 제약: 표본 문구도 서버 응답 proposed.sample.label(ADR-029 제안)이라 문구가 고정이 아니다. 지금 문구 3종
   * (표본 판정 가능 (100명 이상) · 표본 적음 (100명 미만) · 표본 보류 (30명 미만)) 기준으로 맞췄고,
   * 서버 문구가 길어지면 148을 넘어 카드 밖으로 넘칠 수 있으니 문구가 바뀔 때 다시 확인한다.
   * 한 줄 고정은 1400px 이상에서만이다(ROC-274). 1280~1400에서는 카드 폭이 155~172로 줄어 137px 문구가 안쪽 여백 16을 넘어 카드 테두리에 닿거나
   * (Windows 세로 스크롤바가 있으면 2px 넘쳐) 잘리므로, 그 구간에서는 줄바꿈을 허용한다(카드 6장이 함께 한 줄 높아진다).
   */
  isLine1Unwrapped?: boolean;
  /** 레이블에 마우스를 올리면 보이는 보충 설명(title). Figma에 자리가 없는 설명을 레이아웃 변화 없이 덧붙인다. */
  hint?: string;
  value: ReactNode;
  line1?: { long: string; short?: string };
  line2?: ReactNode;
}

/** 직전 기간 대비 변화량 줄. 변화량이 없으면 줄을 그리지 않는다. */
function compareLine(unit: TrendUnit, delta: string | null): ReactNode {
  if (delta === null) return undefined;
  return (
    <>
      <Responsive long={compareLabel(unit)} short={compareShortLabel(unit)} />
      <span className={DELTA_CLASS[deltaTone(delta)]}>{delta}</span>
    </>
  );
}

/**
 * 응답에 있는 값으로 카드 목록을 만든다. proposed의 해당 블록이 없으면 그 카드는 빠진다.
 * 변화량 줄(최근 주 vs 직전 주)은 응답 trend의 마지막 칸과 proposed.previous(끝에서 두 번째 칸)의 차이다.
 * 핵심 지표(core)는 고른 기간 전체의 값이라 칸 하나인 previous와 비교하지 않는다.
 * 표본 보류(30명 미만)면 직전 기간 비교 대신 수집 일수(Figma 122:2433 "수집 6일째")를 보인다.
 * 운영 기간 일부만 고르면 "고른 기간 N일"이다(formatCollectionSpan, ROC-57).
 */
function buildCards(metrics: ProductMetrics, unit: TrendUnit): MetricCardDef[] {
  const { core, conversionRate } = metrics;
  const proposed = metrics.proposed ?? {};
  const previous = proposed.previous ?? {};
  const latest = metrics.trend.at(-1);
  const cards: MetricCardDef[] = [];
  const heldLine = isSmallSample(core)
    ? formatCollectionSpan(metrics.collection.listedAt, metrics.range)
    : undefined;
  const compareOrHeld = (delta: () => string | null): ReactNode =>
    heldLine ?? compareLine(unit, delta());

  const interval = proposed.conversionInterval;
  cards.push({
    key: 'conversion',
    label: '가상 구매 전환율',
    value: <RateText rate={conversionRate} />,
    line1: interval && {
      long: formatInterval(interval),
      short: formatIntervalShort(interval),
    },
    line2: compareOrHeld(() => formatPointDelta(latest?.conversionRate, previous.conversionRate)),
  });
  cards.push({
    key: 'buyers',
    label: '가상 구매자',
    value: formatCount(core.uniqueBuyers),
    line1: { long: `가상 구매 ${formatCount(core.purchases, '건')}` },
    line2: compareOrHeld(() =>
      latest === undefined || previous.uniqueBuyers === undefined
        ? null
        : formatCountDelta(latest.uniqueBuyers, previous.uniqueBuyers),
    ),
  });
  cards.push({
    key: 'viewers',
    label: '조회한 사람 (표본 수)',
    shortLabel: '조회한 사람',
    value: formatCount(core.uniqueViewers),
    line1: proposed.sample && {
      long: proposed.sample.label,
      short: proposed.sample.shortLabel,
    },
    isLine1Unwrapped: true,
    line2: compareOrHeld(() =>
      latest === undefined || previous.uniqueViewers === undefined
        ? null
        : formatCountDelta(latest.uniqueViewers, previous.uniqueViewers),
    ),
  });
  if (proposed.impression) {
    const { impression } = proposed;
    cards.push({
      key: 'view-rate',
      label: '노출 대비 조회율',
      hint: IMPRESSION_BASIS_HINT,
      value: <RateText rate={impression.viewRate} />,
      line1: {
        long: `노출된 사람 ${formatCount(impression.uniqueImpressed)}`,
        short: `노출 ${formatCount(impression.uniqueImpressed)}`,
      },
      // 서버는 칸별 노출 집계가 없어(previous.viewRate는 늘 null) 마지막 칸의 조회율이 없다.
      // 기간 전체 조회율과 칸 하나의 값을 비교하지 않고 줄을 비운다.
      line2: compareOrHeld(() => null),
    });
  }
  if (proposed.categoryBaseline) {
    const baseline = proposed.categoryBaseline;
    cards.push({
      key: 'baseline',
      label: `기존 ${baseline.categoryName} 평균 대비`,
      shortLabel: '기존 평균 대비',
      isLabelWrappable: true,
      // 비교 대상이 없거나 이 상품 조회자가 없으면 ratio·conversionRate가 null이라 "-"를 보인다(ADR-040).
      value: formatRatioTimes(baseline.ratio),
      line1: {
        long: `기존 평균 ${formatRate(baseline.conversionRate)}`,
        short: `기존 ${formatRate(baseline.conversionRate)}`,
      },
      line2: (
        <>
          <span>판정</span>
          <JudgementPill judgement={baseline.judgement} />
        </>
      ),
    });
  }
  if (proposed.pricePosition) {
    const price = proposed.pricePosition;
    cards.push({
      key: 'price',
      // 기준은 카테고리 중앙값·25~75% 구간이다(ADR-035, Figma 116:2052·123:2442).
      label: '가격 위치 (중앙값 대비)',
      shortLabel: '가격 위치',
      value: formatSignedPercent(price.diffRate),
      // 가격은 100g(ml)당 원이다(공통 ADR-041 제안, backend ADR dashboard-judgements). Figma 문구에는 단위가 없어 서버가 준 단위를 앞에 붙인다.
      line1: {
        long: `${price.amountUnit ? `100${price.amountUnit}당 ` : ''}중앙값 ${formatPrice(price.medianPrice)}`,
      },
      line2: (
        <Responsive
          long={`25~75% ${formatPriceRange(price.p25Price, price.p75Price)}`}
          short={`25~75% ${formatPriceRangeShort(price.p25Price, price.p75Price)}`}
        />
      ),
    });
  }
  return cards;
}

/** 핵심 지표 카드 줄(Figma 116:2005). 데스크톱은 한 줄 6장, 모바일은 2열(123:2363). */
function MetricCards({ metrics, unit }: { metrics: ProductMetrics; unit: TrendUnit }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 xl:flex xl:gap-3">
      {buildCards(metrics, unit).map((card) => (
        <div
          key={card.key}
          role="group"
          aria-label={card.label}
          className="flex min-w-0 flex-col gap-1 rounded-md border border-line bg-surface p-4 xl:flex-1"
        >
          <p
            title={card.hint}
            className={cx(
              'text-caption text-sub',
              !card.isLabelWrappable && 'xl:whitespace-nowrap',
            )}
          >
            <Responsive long={card.label} short={card.shortLabel} />
            <HintForAssistiveTech hint={card.hint} />
          </p>
          <p className="text-kpi text-fg">{card.value}</p>
          {card.line1 && (
            <p
              className={cx(
                'text-caption text-cap',
                card.isLine1Unwrapped && 'min-[1400px]:whitespace-nowrap',
              )}
            >
              <Responsive {...card.line1} />
            </p>
          )}
          {card.line2 && (
            <p className="flex flex-wrap items-center gap-x-1 text-caption text-cap">
              {card.line2}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

/**
 * 불러오는 중(Figma 200:4267). 상품 요약·선택·카드 자리를 같은 배치로 둔다.
 * Figma는 페이지 제목·탭도 막대로 그렸지만, 제목·탭은 조회와 상관없이 바로 보여 실제 글자로 둔다.
 */
function DashboardSkeleton() {
  return (
    <SkeletonGroup label="대시보드를 불러오는 중" className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <DashboardProductBarSkeleton />
        <CollectionBasisSkeleton />
      </div>
      <MetricsSkeletonBody />
    </SkeletonGroup>
  );
}

/** 수집 기준 캡션 자리(Figma 378:3903, 383×12.6) */
function CollectionBasisSkeleton() {
  return (
    <div data-testid="collection-basis-skeleton">
      <Skeleton className="h-3 w-96 max-w-full" />
    </div>
  );
}

/** 카드·추이·고객군 자리(Figma 200:4267의 같은 부분). */
function MetricsSkeletonBody() {
  return (
    <>
      <div className="grid grid-cols-2 gap-2.5 xl:flex xl:gap-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div
            key={index}
            className="flex min-w-0 flex-col gap-2 rounded-md border border-line bg-surface p-4 xl:flex-1"
          >
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-3 w-full" />
            <div className="flex gap-1.5">
              <Skeleton className="h-3 w-3/5" />
              <Skeleton className="h-3 w-1/4" />
            </div>
          </div>
        ))}
      </div>
      <TrendPanelSkeleton />
      <div className="grid gap-5 xl:grid-cols-2 xl:gap-4">
        <SegmentPanelSkeleton />
        <SegmentPanelSkeleton />
      </div>
    </>
  );
}

const PANEL_SKELETON_CLASS =
  'flex flex-col gap-3 rounded-md border border-line bg-surface px-3.5 py-4 xl:p-5';

/** 기간별 추이 자리(Figma 200:4267). 제목·설명·범례 막대와 주별 막대 3개 */
function TrendPanelSkeleton() {
  return (
    <div className={PANEL_SKELETON_CLASS}>
      <div className="flex justify-between">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-3 w-24 max-xl:hidden" />
      </div>
      <Skeleton className="h-3 w-full xl:w-3/5" />
      <Skeleton className="h-3 w-40 max-xl:hidden" />
      <div className="flex h-36 items-end justify-around px-4 xl:h-80 xl:px-15">
        {[0.9, 0.8, 0.65].map((ratio) => (
          <div key={ratio} className="w-10 xl:w-14" style={{ height: `${ratio * 100}%` }}>
            <Skeleton className="size-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** 고객군 반응·연령대×성별 표 자리(Figma 200:4267) */
function SegmentPanelSkeleton() {
  return (
    <div className={PANEL_SKELETON_CLASS}>
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-3 w-full" />
      {Array.from({ length: 7 }, (_, index) => (
        <div key={index} className="flex items-center gap-3">
          <Skeleton className="h-3 w-10" />
          <Skeleton className="h-2 flex-1" />
          <Skeleton className="h-3 w-16" />
        </div>
      ))}
    </div>
  );
}

/** 지표만 불러오는 중. 조건 영역 아래 카드·추이·고객군 자리만 바꾼다. */
function MetricsSkeleton() {
  return (
    <SkeletonGroup label="지표를 불러오는 중" className="flex flex-col gap-5">
      <MetricsSkeletonBody />
    </SkeletonGroup>
  );
}
