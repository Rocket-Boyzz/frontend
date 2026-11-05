import { useId } from 'react';
import { cx } from '../../components/ui/classNames';
import { comparisonRateMax, percentOf } from './chartScale';
import { formatCount, formatIntervalRange, formatRate } from './dashboardFormat';
import { isSmallSample } from './dashboardGroups';
import type { ProductMetrics, Ratio } from './dashboardTypes';
import { RateText } from './RateText';
import { Responsive } from './Responsive';

/*
 * SCR-023 상품 간 비교 · 같은 카테고리(ROC-59, FR-037·FR-038). 데스크톱은 Figma 117:2049(568×253, 막대 한 줄), 모바일은 123:2494(막대 위 머리글).
 * 이 상품 / 다른 테스트 상품 평균 / 기존 상품 평균을 같은 전환율 축으로 그린다. 값은 응답 proposed.categoryBaseline이다(backend ADR 2026-11-04-dashboard-category-baseline).
 *
 * - 상품·기업 개수 "(N개)"는 그리지 않는다. 다른 기업 상품 수가 드러나서 backend·공통 ADR-050이 응답에서 뺐다(frontend ADR 2026-11-05-category-comparison-display).
 * - 95% 구간은 세 줄 모두 데스크톱 값 옆에 "조회자 N명 · 20.0~28.3%"로 보인다(Figma 117:2058·2066·2073). 이 상품은 proposed.conversionInterval,
 *   평균은 categoryBaseline(.testProducts).conversionInterval(ROC-205, backend ADR 2026-11-05-category-baseline-interval)이다.
 *   평균 구간은 합한 값의 윌슨 구간이라 실제보다 좁을 수 있는 표시용 값이다. 없으면(조회자 합 0 등) 구간만 빼고 줄은 그대로 그린다. 모바일은 Figma에 구간이 없다(123:2499).
 * - 막대 축은 0~1로 고정하지 않는다. 평균 전환율은 1(100%)을 넘을 수 있다(chartScale.comparisonRateMax).
 * - 소표본(조회자 30명 미만)은 값은 보이되 "표본 적음"을 붙이고 막대를 흐리게 둔다(FR-038, 추이 모바일 목록과 같은 규칙).
 *   구간은 이 상품 줄만 소표본이면 "표본 적음"으로 바꾸고, 평균 줄은 서버가 준 구간을 소표본이어도 보인다(사용자 결정 2026-11-05).
 * - 비교할 값이 없으면(평균 null: 기존 상품 없음, testProducts null: 다른 기업이 적음) 그 줄은 "-"와 "비교 대상 없음"으로 둔다.
 *   이유(다른 기업 수)를 밝히지 않는다. Figma에 이 상태 프레임이 없어 기존 토큰으로 만들었다.
 */

interface ComparisonRow {
  key: 'self' | 'test' | 'existing';
  label: string;
  /** 모바일 머리글 문구(Figma 123:2502 "다른 테스트 평균"). 없으면 같은 문구 */
  shortLabel?: string;
  rate: Ratio | null;
  uniqueViewers: number;
  isSmall: boolean;
  interval?: { lower: Ratio; upper: Ratio };
}

function buildRows(metrics: ProductMetrics): ComparisonRow[] | undefined {
  const baseline = metrics.proposed?.categoryBaseline;
  if (!baseline) return undefined;
  const { testProducts } = baseline;
  return [
    {
      key: 'self',
      label: '이 상품',
      rate: metrics.conversionRate,
      uniqueViewers: metrics.core.uniqueViewers,
      isSmall: isSmallSample(metrics.core),
      interval: metrics.proposed?.conversionInterval,
    },
    {
      key: 'test',
      label: '다른 테스트 상품 평균',
      shortLabel: '다른 테스트 평균',
      rate: testProducts?.conversionRate ?? null,
      uniqueViewers: testProducts?.uniqueViewers ?? 0,
      isSmall: testProducts?.smallSample ?? false,
      interval: testProducts?.conversionInterval,
    },
    {
      key: 'existing',
      label: '기존 상품 평균',
      rate: baseline.conversionRate,
      uniqueViewers: baseline.uniqueViewers,
      isSmall: baseline.smallSample,
      interval: baseline.conversionInterval,
    },
  ];
}

/** 막대 색: 이 상품은 point, 평균은 primary, 소표본은 흐리게(추이 모바일 목록의 소표본 막대와 같은 line2). 값이 없으면 막대가 없다. */
function fillClass(row: ComparisonRow): string {
  if (row.isSmall) return 'bg-line2';
  return row.key === 'self' ? 'bg-point' : 'bg-primary';
}

/**
 * 데스크톱 값 옆 보조 글: "조회자 214명 · 27.2~39.7%", 값이 없으면 "비교 대상 없음".
 * 소표본은 "표본 적음"을 붙인다. 이 상품 줄은 구간 대신 "표본 적음"이고(FR-038), 평균 줄은 서버가 준 구간을 그대로 보이고
 * 그 뒤에 붙인다: "조회자 8명 · 19.0~25.4% · 표본 적음"(사용자 결정 2026-11-05, backend ADR 2026-11-05-category-baseline-interval 4항).
 */
function desktopSub(row: ComparisonRow): string {
  if (row.rate === null) return '비교 대상 없음';
  const parts = [`조회자 ${formatCount(row.uniqueViewers)}`];
  const replacesIntervalWhenSmall = row.key === 'self';
  if (row.interval && !(row.isSmall && replacesIntervalWhenSmall)) {
    parts.push(formatIntervalRange(row.interval));
  }
  if (row.isSmall) parts.push('표본 적음');
  return parts.join(' · ');
}

/** 모바일 머리글 값: "33.2% · 214명"(Figma 123:2499), 소표본은 "· 표본 적음", 값이 없으면 "- · 비교 대상 없음" */
function mobileValue(row: ComparisonRow): string {
  if (row.rate === null) return '- · 비교 대상 없음';
  return `${formatRate(row.rate)} · ${formatCount(row.uniqueViewers)}${row.isSmall ? ' · 표본 적음' : ''}`;
}

const PANEL_CLASS =
  'flex flex-col gap-2.5 rounded-md border border-line3 bg-surface px-3.5 py-4 xl:col-start-2 xl:gap-3 xl:p-5';

/**
 * 상품 간 비교 패널. 응답에 categoryBaseline이 없으면(카테고리 없음·세부 카테고리 아님·기간이 운영 기간 밖) 그리지 않는다.
 * 데스크톱은 퍼널과 한 줄 2열(Figma 117:2023, 간격 16)의 오른쪽 칸 자리다. 퍼널 패널은 이 작업 범위가 아니라 왼쪽 칸은 비어 있다.
 */
export function ProductComparisonPanel({ metrics }: { metrics: ProductMetrics }) {
  const titleId = useId();
  const rows = buildRows(metrics);
  if (!rows) return null;
  const axisMax = comparisonRateMax(Math.max(0, ...rows.map((row) => row.rate ?? 0)));

  return (
    <div className="xl:grid xl:grid-cols-2 xl:gap-4">
      <section aria-labelledby={titleId} className={PANEL_CLASS}>
        <h3 id={titleId} className="text-panel text-fg">
          <Responsive long="상품 간 비교 · 같은 카테고리" short="상품 간 비교" />
        </h3>
        <p className="text-caption text-sub max-xl:hidden">
          가상 구매 전환율(조회자 중 가상 구매자). 평균은 전체 구매자 ÷ 전체 조회자입니다.
        </p>
        {/* 데스크톱은 세 줄이 같은 열(레이블 150 · 트랙 · 값 글자 폭)을 나눠 써서 트랙 길이가 줄마다 같다(subgrid). */}
        <ul className="flex flex-col gap-2.5 xl:grid xl:grid-cols-[150px_minmax(0,1fr)_auto] xl:gap-x-2.5 xl:gap-y-3">
          {rows.map((row) => (
            <ComparisonBarRow key={row.key} row={row} axisMax={axisMax} />
          ))}
        </ul>
      </section>
    </div>
  );
}

function ComparisonBarRow({ row, axisMax }: { row: ComparisonRow; axisMax: number }) {
  const isSelf = row.key === 'self';
  // 흐림은 값이 있는 소표본 줄에만 준다. 값이 없는 "비교 대상 없음" 줄은 소표본 표시와 상관없이 같은 글자색이다.
  const isMuted = row.isSmall && row.rate !== null;
  return (
    <>
      {/* 이 상품과 평균 줄 사이 구분선은 데스크톱에만 있다(Figma 117:2059). */}
      {row.key === 'test' && (
        <li
          role="presentation"
          aria-hidden="true"
          className="h-px bg-line3 max-xl:hidden xl:col-span-3"
        />
      )}
      <li
        data-row={row.key}
        className={cx(
          'grid grid-cols-[minmax(0,1fr)_auto] gap-y-1 max-xl:gap-x-2',
          'xl:col-span-3 xl:grid-cols-subgrid xl:items-center xl:gap-y-0',
          isMuted ? 'text-cap' : 'text-fg',
        )}
      >
        <span className={cx('text-body-sm', isSelf && 'xl:text-body-sm-strong')}>
          <Responsive long={row.label} short={row.shortLabel} />
        </span>
        <span className="col-span-2 row-start-2 h-2 overflow-hidden rounded-bar bg-sunk2 xl:col-span-1 xl:col-start-2 xl:row-start-1 xl:h-2.5 xl:rounded-full">
          {row.rate !== null && (
            <span
              data-testid="comparison-fill"
              className={cx('block h-full rounded-bar xl:rounded-[5px]', fillClass(row))}
              style={{ width: percentOf(Math.min(row.rate, axisMax), axisMax) }}
            />
          )}
        </span>
        <span className="col-start-2 row-start-1 text-body-sm xl:col-start-3">
          {/* 데스크톱: 굵은 값 + 보조 글(Figma 117:2056). 모바일: "33.2% · 214명" 한 줄(123:2499) */}
          <span className="flex items-center gap-x-1 whitespace-nowrap max-xl:hidden">
            <span className="text-body-sm-strong">
              <RateText rate={row.rate} />
            </span>
            <span className="text-caption text-cap">{desktopSub(row)}</span>
          </span>
          <span className="text-body-sm-strong whitespace-nowrap xl:hidden">
            {mobileValue(row)}
          </span>
        </span>
      </li>
    </>
  );
}
