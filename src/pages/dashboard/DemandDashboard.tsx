import { type ReactNode, useId } from 'react';
import { Link } from 'react-router';
import { EmptyState } from '../../components/shop/EmptyState';
import { type LoadError, LoadErrorNotice } from '../../components/shop/LoadErrorNotice';
import { formatPrice } from '../../components/shop/formatPrice';
import { ProductImage } from '../../components/shop/ProductImage';
import {
  buttonClassName,
  SelectField,
  Skeleton,
  SkeletonGroup,
  TabChip,
} from '../../components/ui';
import { cx } from '../../components/ui/classNames';
import { ROUTES } from '../../routes/paths';
import { CollectionBasisCaption, NoCollectedData, SampleHeldNotice } from './DashboardSampleState';
import { hasCollectedData, isSmallSample } from './dashboardGroups';
import { formatCollectionSpan } from './dashboardPeriods';
import { RateText } from './RateText';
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
  formatPeriod,
  formatPointDelta,
  formatRate,
  formatRatioTimes,
  formatSignedPercent,
  formatPriceRange,
  formatPriceRangeShort,
} from './dashboardFormat';
import type {
  CompanyProduct,
  DashboardPeriod,
  Judgement,
  JudgementTone,
  ProductMetrics,
  TrendUnit,
} from './dashboardTypes';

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
  /** 지표 응답(BE-API §10 + ADR-029 제안 필드). */
  metrics: ProductMetrics | undefined;
  /** 상품 목록을 처음 불러오는 중. 화면 전체를 자리표시로 그린다(Figma 200:4267). */
  isLoading?: boolean;
  /**
   * 지표만 불러오는 중(조건을 바꿔 다시 조회할 때 포함). 상품 요약·조건 선택은 그대로 두고
   * 한 줄 요약·카드 자리만 자리표시로 바꾼다. 방금 조작한 선택 칸·칩과 포커스가 사라지지 않게 한다(NFR-012).
   */
  isMetricsLoading?: boolean;
  /** 지표 조회 실패. 값이 있으면 오류 상태다. */
  error?: LoadError;
  onRetry?: () => void;
}

const STATUS_LABEL: Record<CompanyProduct['status'], string> = {
  listed: '진열 중',
  hidden: '진열 중단',
};

const UNIT_OPTIONS: readonly { unit: TrendUnit; label: string }[] = [
  { unit: 'day', label: '일별' },
  { unit: 'week', label: '주별' },
];

/** 데스크톱·모바일 문구가 다를 때(Figma 116:1935 · 123:2363). 모바일은 xl 미만. */
function Responsive({ long, short }: { long: string; short?: string }) {
  if (short === undefined || short === long) return <>{long}</>;
  return (
    <>
      <span className="max-xl:hidden">{long}</span>
      <span className="xl:hidden">{short}</span>
    </>
  );
}

/**
 * SCR-023 수요 검증 대시보드 상단과 핵심 지표(ROC-53).
 * 상품 요약·상품/기간/추이 단위 선택·한 줄 요약·핵심 지표 카드까지 그린다.
 * 추이 차트·고객군(ROC-55)은 카드 아래에 이어 붙인다. 수집 데이터가 없으면 카드 대신 안내를,
 * 표본이 30명 미만이면 카드 위에 판정 보류 안내를 그린다(ROC-57).
 */
export function DemandDashboard(props: DemandDashboardProps) {
  const { products, selectedProductId, isLoading, isMetricsLoading, error, onRetry, metrics } =
    props;

  if (isLoading) return <DashboardSkeleton />;

  if (products.length === 0) {
    return (
      <EmptyState
        title="아직 진열된 상품이 없어요"
        description="상품을 만들어 진열 요청하고 운영자 승인을 받으면 이곳에서 소비자 반응을 볼 수 있어요."
      >
        <Link to={ROUTES.bizCreate.path} className={buttonClassName({ variant: 'point' })}>
          상품 생성 도우미로 가기
        </Link>
      </EmptyState>
    );
  }

  const product = products.find((item) => item.id === selectedProductId) ?? products[0];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <ProductBar {...props} product={product} />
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
            {metrics.proposed?.summary && <Takeaway segments={metrics.proposed.summary} />}
            {isSmallSample(metrics.core) && (
              <SampleHeldNotice uniqueViewers={metrics.core.uniqueViewers} />
            )}
            <MetricCards metrics={metrics} unit={props.unit} />
            <TrendPanel metrics={metrics} unit={props.unit} />
            <SegmentPanels metrics={metrics} />
          </>
        ) : (
          <NoCollectedData
            statusLabel={STATUS_LABEL[product.status]}
            listedAt={metrics.collection.listedAt}
          />
        ))
      )}
    </div>
  );
}

function ProductBar({
  product,
  products,
  onProductChange,
  periods,
  selectedPeriodId,
  onPeriodChange,
  unit,
  onUnitChange,
}: DemandDashboardProps & { product: CompanyProduct }) {
  const unitLabelId = useId();
  const price = formatPrice(product.price);
  const status = STATUS_LABEL[product.status];
  const category = product.categoryPath;
  // 모바일은 대분류를 빼고 "테스트 가격"도 뺀다(Figma 123:2363).
  const shortCategory = category?.split(' > ').slice(1).join(' > ');
  const meta = [category, `테스트 가격 ${price}`, status].filter(Boolean).join(' · ');
  const shortMeta = [shortCategory, price, status].filter(Boolean).join(' · ');

  return (
    <div className="flex flex-col gap-4 pt-2 xl:flex-row xl:items-end xl:justify-between">
      <div className="flex min-w-0 items-center gap-3.5">
        <ProductImage
          imageUrl={product.mainImageUrl ?? ''}
          alt=""
          size="S"
          className="size-16 shrink-0"
        />
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="text-body-strong break-keep text-fg xl:text-h3">{product.name}</h2>
          <p className="text-body-sm text-sub max-xl:hidden">{meta}</p>
          <p className="text-body-sm text-sub xl:hidden">{shortMeta}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full xl:w-50">
          <SelectField
            label="상품"
            value={product.id}
            onChange={(event) => onProductChange(event.target.value)}
            labelHiddenBelow="xl"
          >
            {products.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </SelectField>
        </div>
        <div className="min-w-0 flex-1 xl:w-60 xl:flex-none">
          <SelectField
            label="기간"
            value={selectedPeriodId}
            onChange={(event) => onPeriodChange(event.target.value)}
            labelHiddenBelow="xl"
          >
            {periods.map((period) => (
              <option key={period.id} value={period.id}>
                {formatPeriod(period)}
              </option>
            ))}
          </SelectField>
        </div>
        <div className="flex flex-col gap-1.5">
          <span id={unitLabelId} className="text-body-sm-strong text-fg max-xl:sr-only">
            추이 단위
          </span>
          <div role="group" aria-labelledby={unitLabelId} className="flex gap-1">
            {UNIT_OPTIONS.map((option) => (
              <TabChip
                key={option.unit}
                selected={unit === option.unit}
                onClick={() => onUnitChange(option.unit)}
              >
                {option.label}
              </TabChip>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** 한 줄 요약(Figma 116:2004). 서버/AI 결론 자리라 받은 문장을 그대로 보이고 강조 조각만 굵게 한다. */
function Takeaway({ segments }: { segments: { text: string; emphasis?: boolean }[] }) {
  return (
    <p className="text-body-sm break-keep text-fg xl:text-body-lg">
      {segments.map((segment, index) =>
        segment.emphasis ? (
          <strong key={index} className="text-body-sm-strong xl:text-body-strong">
            {segment.text}
          </strong>
        ) : (
          segment.text
        ),
      )}
    </p>
  );
}

const PILL_CLASS: Record<JudgementTone, string> = {
  positive: 'bg-ok-tint text-ok',
  neutral: 'bg-sunk2 text-fg2',
  caution: 'bg-tint text-point-ink',
  negative: 'bg-err text-on-ink',
};

/** Figma Judgement Pill(114:114) */
function JudgementPill({ judgement }: { judgement: Judgement }) {
  return (
    <span
      className={cx(
        'inline-flex items-center rounded-[4px] px-1.5 py-0.5 text-badge',
        PILL_CLASS[judgement.tone],
      )}
    >
      {judgement.label}
    </span>
  );
}

const DELTA_CLASS = { up: 'text-ok', down: 'text-err', flat: 'text-cap' } as const;

interface MetricCardDef {
  key: string;
  label: string;
  shortLabel?: string;
  /**
   * 레이블 길이가 응답(소분류 이름)에 따라 달라 넘치면 줄바꿈한다. 나머지 고정 문구는 데스크톱에서 한 줄로 둔다:
   * Figma 레이블 폭 148에 "가격 위치 (카테고리 평균 대비)"가 약 147.7px로 꼭 맞아, 브라우저 반올림으로 두 줄이 되면 카드 6장이 함께 높아진다.
   */
  isLabelWrappable?: boolean;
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
 * 응답에 있는 값으로 카드 목록을 만든다. ADR-029 제안 필드가 없으면 그 카드는 빠진다.
 * 표본 보류(30명 미만)면 직전 기간 비교 대신 수집 일수(Figma 122:2433 "수집 6일째")를 보인다.
 * 운영 기간 일부만 고르면 "고른 기간 N일"이다(formatCollectionSpan, ROC-57).
 */
function buildCards(metrics: ProductMetrics, unit: TrendUnit): MetricCardDef[] {
  const { core, conversionRate } = metrics;
  const proposed = metrics.proposed ?? {};
  const previous = proposed.previous ?? {};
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
    line2: compareOrHeld(() => formatPointDelta(conversionRate, previous.conversionRate)),
  });
  cards.push({
    key: 'buyers',
    label: '가상 구매자',
    value: formatCount(core.uniqueBuyers),
    line1: { long: `가상 구매 ${formatCount(core.purchases, '건')}` },
    line2: compareOrHeld(() =>
      previous.uniqueBuyers === undefined
        ? null
        : formatCountDelta(core.uniqueBuyers, previous.uniqueBuyers),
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
    line2: compareOrHeld(() =>
      previous.uniqueViewers === undefined
        ? null
        : formatCountDelta(core.uniqueViewers, previous.uniqueViewers),
    ),
  });
  if (proposed.impression) {
    const { impression } = proposed;
    cards.push({
      key: 'view-rate',
      label: '노출 대비 조회율',
      value: <RateText rate={impression.viewRate} />,
      line1: {
        long: `노출된 사람 ${formatCount(impression.uniqueViewers)}`,
        short: `노출 ${formatCount(impression.uniqueViewers)}`,
      },
      line2: compareOrHeld(() => formatPointDelta(impression.viewRate, previous.viewRate)),
    });
  }
  if (proposed.categoryBaseline) {
    const baseline = proposed.categoryBaseline;
    cards.push({
      key: 'baseline',
      label: `기존 ${baseline.categoryName} 평균 대비`,
      shortLabel: '기존 평균 대비',
      isLabelWrappable: true,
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
      label: '가격 위치 (카테고리 평균 대비)',
      shortLabel: '가격 위치',
      value: formatSignedPercent(price.diffRate),
      line1: { long: `평균 ${formatPrice(price.averagePrice)}` },
      line2: (
        <Responsive
          long={`참고 범위 ${formatPriceRange(price.refLowPrice, price.refHighPrice)}`}
          short={`범위 ${formatPriceRangeShort(price.refLowPrice, price.refHighPrice)}`}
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
          className="flex min-w-0 flex-col gap-1 rounded-md border border-line3 bg-surface p-4 xl:flex-1"
        >
          <p
            className={cx(
              'text-caption text-sub',
              !card.isLabelWrappable && 'xl:whitespace-nowrap',
            )}
          >
            <Responsive long={card.label} short={card.shortLabel} />
          </p>
          <p className="text-kpi text-fg">{card.value}</p>
          {card.line1 && (
            <p className="text-caption text-cap">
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

/** 입력칸 자리(Figma 200:4267): 레이블 막대 + 테두리 칸 안의 글줄 막대. */
function SkeletonField({ className }: { className: string }) {
  return (
    <div className={cx('flex flex-col gap-1.5', className)}>
      <Skeleton className="h-3 w-8 max-xl:hidden" />
      <div className="flex h-11 items-center rounded-sm border border-line2 bg-surface px-3">
        <Skeleton className="h-3 w-4/5" />
      </div>
    </div>
  );
}

/**
 * 불러오는 중(Figma 200:4267). 상품 요약·선택·요약 문장·카드 자리를 같은 배치로 둔다.
 * Figma는 페이지 제목·탭도 막대로 그렸지만, 제목·탭은 조회와 상관없이 바로 보여 실제 글자로 둔다.
 */
function DashboardSkeleton() {
  return (
    <SkeletonGroup label="대시보드를 불러오는 중" className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <div className="flex flex-col gap-4 pt-2 xl:flex-row xl:items-end xl:justify-between">
          <div className="flex items-center gap-3.5">
            <Skeleton className="size-16 shrink-0" />
            <div className="flex flex-col gap-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-60 max-w-full" />
            </div>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <SkeletonField className="w-full xl:w-50" />
            <SkeletonField className="min-w-0 flex-1 xl:w-60 xl:flex-none" />
            <div className="flex flex-col gap-1.5">
              <Skeleton className="h-3 w-14 max-xl:hidden" />
              <div className="flex gap-1">
                <div className="flex h-9 w-14 items-center justify-center rounded-pill border border-line2 bg-surface">
                  <Skeleton className="h-3 w-6" />
                </div>
                <Skeleton className="h-9 w-14 rounded-pill" />
              </div>
            </div>
          </div>
        </div>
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

/** 한 줄 요약·카드 자리(Figma 200:4267의 같은 부분). */
function MetricsSkeletonBody() {
  return (
    <>
      <Skeleton className="h-3.5 w-full" />
      <div className="grid grid-cols-2 gap-2.5 xl:flex xl:gap-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div
            key={index}
            className="flex min-w-0 flex-col gap-2 rounded-md border border-line3 bg-surface p-4 xl:flex-1"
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
  'flex flex-col gap-3 rounded-md border border-line3 bg-surface px-3.5 py-4 xl:p-5';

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

/** 지표만 불러오는 중. 조건 영역 아래 한 줄 요약·카드 자리만 바꾼다. */
function MetricsSkeleton() {
  return (
    <SkeletonGroup label="지표를 불러오는 중" className="flex flex-col gap-5">
      <MetricsSkeletonBody />
    </SkeletonGroup>
  );
}
