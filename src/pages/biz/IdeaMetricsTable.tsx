import { type ReactNode, useId } from 'react';
import { Notice } from '../../components/ui';
import { cx } from '../../components/ui/classNames';
import { BasisChip, DirectionBadge } from './AnalysisBadges';
import type { IdeaTrend } from './ideaAnalysisTypes';
import { SectionHead } from './SectionHead';
import { combinationRows, type MetricRow, metricRows } from './ideaAnalysisView';

/*
 * SCR-018 요소별 지표 표(Figma 473:4252). 데스크톱은 표, 모바일은 요소마다 쌓는 카드(479:4533)다.
 * 같은 마크업을 쓰고 칸 이름은 모바일에서만 보인다(데스크톱은 표 머리가 대신하고 낭독용으로만 남긴다).
 * 값은 서버가 계산한 facts를 그대로 옮긴다. 막대는 길이만 정하고, 값이 없으면 막대와 수치를 만들지 않는다(AIR-013).
 */

function description(productName: string): string {
  return `식품 안 비중은 요소끼리 식품 분야에서 한 번에 조회해 비교한 값이에요(가장 큰 요소 = 100%). 상품 낱말은 그 상품 클릭만 세서 구조적으로 작게 나와요. ‘이 상품과 함께’는 재료·형태를 상품에 붙인 검색어가 ${productName} 분야에서 받는 클릭이에요. 검색 수는 분야를 가리지 않는 네이버 전체 검색이에요.`;
}
const SINGLE_ELEMENT_NOTICE = '비교할 요소가 하나뿐이라 순위를 표시하지 않습니다.';
/** 표 머리와 칸 너비(Figma 473:4256). 앞뒤 고정 칸 외에는 너비 비율로 나눈다. */
const COLUMNS =
  'xl:grid-cols-[116px_92px_minmax(0,171.63fr)_minmax(0,188.79fr)_minmax(0,154.47fr)_92px_minmax(0,223.12fr)]';
const HEAD_LABELS = [
  '요소',
  '최근 4주',
  '식품 안 비중 · 점선 10%',
  '이 상품과 함께',
  '월 검색 수',
  '관심 연령',
  '표시',
] as const;
/** 식품 안 비중 막대의 10% 기준선 */
const SHARE_BASELINE_PERCENT = 10;

/** 칸 이름. 모바일에서 보이고 데스크톱에서는 낭독용이다. */
function CellLabel({ children }: { children: string }) {
  return <span className="block text-micro text-cap xl:sr-only">{children}</span>;
}

function Bar({
  fill,
  fillClassName,
  hasBaseline = false,
}: {
  /** 0~100(%) */
  fill: number;
  fillClassName: string;
  hasBaseline?: boolean;
}) {
  return (
    <span aria-hidden="true" className="relative block h-2 w-full rounded-full bg-sunk2">
      <span
        className={cx('absolute inset-y-0 left-0 block rounded-full', fillClassName)}
        style={{ width: `${Math.min(100, Math.max(0, fill))}%` }}
      />
      {hasBaseline && (
        <span
          className="absolute -top-0.75 block h-3.5 w-px bg-chart-marker"
          style={{ left: `${SHARE_BASELINE_PERCENT}%` }}
        />
      )}
    </span>
  );
}

function Cell({
  className,
  label,
  isLabelHidden = false,
  children,
}: {
  className?: string;
  label: string;
  /** 모바일에서도 칸 이름을 그리지 않고 낭독용으로만 둔다(Figma 479:4565 표시 칸은 칩 줄만 있다). */
  isLabelHidden?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={cx('flex min-w-0 flex-col gap-1', className)}>
      {isLabelHidden ? <span className="sr-only">{label}</span> : <CellLabel>{label}</CellLabel>}
      {children}
    </div>
  );
}

function Row({ row }: { row: MetricRow }) {
  const nameId = useId();
  return (
    <li
      aria-labelledby={nameId}
      className={cx(
        'grid grid-cols-2 gap-x-3.5 gap-y-2.5 border-b border-line3 px-5 py-3.5 xl:items-center xl:gap-3',
        COLUMNS,
      )}
    >
      <div className="col-span-2 flex items-baseline gap-1.5 xl:col-span-1">
        <span id={nameId} className="text-body-strong text-fg">
          {row.term}
        </span>
        <span className="text-caption text-cap">{row.typeLabel}</span>
      </div>

      <Cell label="최근 4주">
        <DirectionBadge view={row.badge} />
      </Cell>

      <Cell label="식품 안 비중">
        {row.shareFill !== null && (
          <Bar
            fill={row.shareFill}
            fillClassName={row.isProduct ? 'bg-chart-main-soft' : 'bg-chart-main'}
            hasBaseline
          />
        )}
        <span className="text-body-sm text-fg">{row.shareLabel}</span>
      </Cell>

      <Cell label="이 상품과 함께" className="gap-0.5">
        {row.together.kind === 'card' ? (
          <>
            <span className="text-body-sm-strong text-fg">{row.together.name}</span>
            <span
              className={cx(
                'text-caption',
                row.together.isWeak ? 'text-warn-ink' : 'text-primary-ink',
              )}
            >
              {row.together.detail}
            </span>
          </>
        ) : (
          <span className="text-caption text-cap">{row.together.text}</span>
        )}
      </Cell>

      <Cell label="월 검색 수">
        {row.searchFill !== null && <Bar fill={row.searchFill} fillClassName="bg-chart-compare" />}
        <span className="text-body-sm text-fg">{row.searchLabel}</span>
      </Cell>

      <Cell label="관심 연령" className="col-span-2 xl:col-span-1">
        <span className="text-body-sm text-fg">{row.ageLabel}</span>
      </Cell>

      <Cell label="표시" isLabelHidden className="col-span-2 xl:col-span-1">
        {/* Figma 칩 줄이 칸 너비(223px)를 1px 넘어 두 칩이 한 줄에 놓인다. 같은 줄바꿈이 되게 오른쪽으로 6px 여유를 둔다. */}
        {row.chips.length > 0 && (
          <ul className="-mr-1.5 flex flex-wrap gap-1">
            {row.chips.map((chip) => (
              <li key={chip.text}>
                <BasisChip tone={chip.tone}>{chip.text}</BasisChip>
              </li>
            ))}
          </ul>
        )}
      </Cell>
    </li>
  );
}

/** 요소별 지표. 재료끼리 조합의 월 검색 수는 표 아래 한 줄로 붙는다(검색 수만 본다). */
export function IdeaMetricsTable({
  trend,
  productName,
  sectionNumber,
}: {
  trend: IdeaTrend;
  productName: string;
  /** 섹션 머리의 동그라미 번호(ROC-320). 없으면 번호를 그리지 않는다. */
  sectionNumber?: number;
}) {
  const headingId = useId();
  const rows = metricRows(trend);
  const combinations = combinationRows(trend);

  return (
    <section
      aria-labelledby={headingId}
      className="overflow-hidden rounded-md border border-line bg-surface"
    >
      <SectionHead
        number={sectionNumber}
        titleId={headingId}
        title="요소별 지표"
        className="px-5 pt-5 pb-2"
      >
        <p className="text-body-sm text-sub">{description(productName)}</p>
      </SectionHead>
      {rows.length === 1 && (
        <div className="px-5 pb-3">
          <Notice>{SINGLE_ELEMENT_NOTICE}</Notice>
        </div>
      )}
      <div
        aria-hidden="true"
        className={cx(
          'grid gap-3 border-b border-line px-5 py-2.5 text-caption text-cap max-xl:hidden',
          COLUMNS,
        )}
      >
        {HEAD_LABELS.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
      <ul>
        {rows.map((row) => (
          <Row key={row.key} row={row} />
        ))}
      </ul>
      {combinations.map((combination) => (
        <div
          key={combination.term}
          className="flex flex-col gap-2 bg-foot px-5 py-3 xl:flex-row xl:items-center xl:gap-4"
        >
          {/*
            Figma 479:4655: 모바일에서도 이름·설명·월 검색 수가 한 줄(제목 줄)이고 칩은 그 아래 줄이다.
            조합명이 길어 한 줄에 다 안 들어가는 좁은 화면(320·390)에서는 덩어리 단위로 줄을 바꿔 월 검색 수가 잘리지 않게 한다(ROC-274).
            -mr-1: 390에서 짧은 이름은 내용이 칸보다 0.4px 넓어(테두리 1px 몫) 한 줄이 불필요하게 꺾이므로, 오른쪽 안쪽 여백으로 4px 여유를 준다.
          */}
          <div className="-mr-1 flex flex-wrap items-center gap-x-4 gap-y-1 xl:mr-0">
            <span className="text-body-strong wrap-anywhere text-fg">{combination.term}</span>
            <span className="text-caption whitespace-nowrap text-cap">
              조합(재료끼리) · 검색 수만 봄
            </span>
            <span className="text-body-sm-strong whitespace-nowrap text-fg">
              {combination.searchesLabel}
            </span>
          </div>
          {combination.chip && (
            <div>
              <BasisChip tone={combination.chip.tone}>{combination.chip.text}</BasisChip>
            </div>
          )}
        </div>
      ))}
    </section>
  );
}
