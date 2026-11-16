import { cx } from '../../components/ui/classNames';
import { motion } from './motion';
import { Reveal } from './Reveal';
import {
  COMPARISON_COLUMNS,
  COMPARISON_NOTE,
  COMPARISON_ROW_LABELS,
  COMPARISON_SUMMARIES,
  SECTION_IDS,
} from './onboardingContent';
import { SectionLabel } from './SectionLabel';

/** 내일의 장 열(마지막 열)을 강조한다. */
const HIGHLIGHT_INDEX = COMPARISON_COLUMNS.length - 1;

/*
 * 비교표 모션(ROC-335, Figma 906:16158 타임라인 4.3초 구간 · 구역이 화면에 들어온 때부터 잰 지연).
 * 열이 100ms 간격으로 500ms 동안 떠오르고, 강조 열(내일의 장)만 40px, 나머지는 16px 올라온다.
 * 모바일 요약 카드는 Figma에 모션이 없어 같은 열의 값을 카드 순서에 맞춰 쓴다(Figma 값이 아닌 파생 값).
 */
const COLUMN_RISE_DURATION = 500;
const BASE_COLUMN_RISE = { delay: 0, y: 16 } as const;
const METHOD_COLUMN_RISES = [
  { delay: 100, y: 16 },
  { delay: 200, y: 16 },
  { delay: 300, y: 40 },
] as const;

/** 데스크톱 방식 비교표(Figma table 906:16269). 왼쪽 기준 열 + 방식 3열, 내일의 장 열이 강조된다. */
function ComparisonTable() {
  const baseRise = motion('rise', { ...BASE_COLUMN_RISE, duration: COLUMN_RISE_DURATION });
  return (
    <div className="hidden overflow-hidden rounded-card border border-line2 xl:flex">
      <div className={cx('flex w-55 flex-col', baseRise.className)} style={baseRise.style}>
        <div className="h-14 bg-sunk" />
        {COMPARISON_ROW_LABELS.map((label) => (
          <div
            key={label}
            className="flex h-13 items-center border-t border-line px-5 text-body-sm-strong whitespace-nowrap text-sub"
          >
            {label}
          </div>
        ))}
      </div>
      {COMPARISON_COLUMNS.map((column, columnIndex) => {
        const isHighlight = columnIndex === HIGHLIGHT_INDEX;
        const rise = motion('rise', {
          ...METHOD_COLUMN_RISES[columnIndex],
          duration: COLUMN_RISE_DURATION,
        });
        return (
          <div
            key={column.name}
            className={cx(
              'flex min-w-0 flex-1 flex-col',
              // 표 바깥 상자(rounded-card, 테두리 1px)의 안쪽 곡선에 맞춰 오른쪽 위·아래를 둥글린다.
              // 사각으로 두면 바깥 상자에 잘려 오른쪽 아래 모서리의 강조 테두리가 끊긴다.
              isHighlight &&
                'overflow-hidden rounded-r-[calc(var(--radius-card)-1px)] border-2 border-primary bg-tint',
              rise.className,
            )}
            style={rise.style}
          >
            <div
              className={cx(
                'flex h-14 items-center px-5 text-body-strong whitespace-nowrap',
                isHighlight ? 'bg-primary text-on-ink' : 'bg-sunk text-fg',
              )}
            >
              {column.name}
            </div>
            {column.cells.map((cell) => (
              <div
                key={cell}
                className={cx(
                  'flex h-13 items-center border-t px-5 whitespace-nowrap',
                  isHighlight
                    ? 'border-tint2 text-body-sm-strong text-fg'
                    : 'border-line text-body-sm text-sub',
                )}
              >
                {cell}
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

/** 모바일 요약 카드 셋(Figma 모바일 comparison 906:16935). 내일의 장 카드만 강조 테두리다. */
function ComparisonCards() {
  return (
    <ul className="flex flex-col gap-4 xl:hidden">
      {COMPARISON_SUMMARIES.map((summary, index) => {
        const isHighlight = index === HIGHLIGHT_INDEX;
        const rise = motion('rise', {
          ...METHOD_COLUMN_RISES[index],
          duration: COLUMN_RISE_DURATION,
        });
        return (
          <li
            key={summary.name}
            className={cx(
              'flex flex-col gap-1 rounded-panel px-4.5 py-4',
              isHighlight ? 'border-emphasis border-primary bg-tint' : 'bg-sunk',
              rise.className,
            )}
            style={rise.style}
          >
            <p className={cx('text-body-strong', isHighlight ? 'text-primary-ink' : 'text-fg')}>
              {summary.name}
            </p>
            <p className="text-body-sm text-fg2">{summary.measure}</p>
            <p className="text-caption text-sub">{summary.detail}</p>
          </li>
        );
      })}
    </ul>
  );
}

/** 방식 비교(Figma comparison · 방식 비교 906:16263, 모바일 comparison 906:16935). "서비스" 앵커의 도착 구역이다. */
export function ComparisonSection() {
  return (
    <Reveal
      as="section"
      id={SECTION_IDS.service}
      aria-labelledby="biz-comparison-title"
      className="mx-auto box-content flex max-w-288 flex-col gap-4 px-5 pt-12 xl:gap-12 xl:px-4 xl:pt-28"
    >
      <div className="flex flex-col gap-4 xl:gap-3.5">
        <SectionLabel>왜 내일의 장인가</SectionLabel>
        <h2
          id="biz-comparison-title"
          className="text-headline-xs text-fg xl:text-headline-lg xl:whitespace-nowrap"
        >
          설문은 말을 듣고, <br />
          쇼핑은 행동을 봅니다.
        </h2>
      </div>
      <ComparisonTable />
      <ComparisonCards />
      <p className="hidden text-caption whitespace-nowrap text-cap xl:block">{COMPARISON_NOTE}</p>
    </Reveal>
  );
}
