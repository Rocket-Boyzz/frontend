import { useId } from 'react';
import { cx } from '../../components/ui/classNames';
import { percentOf } from './chartScale';
import { buildFunnel, type FunnelDrop } from './dashboardFunnel';
import { formatCount, formatRate } from './dashboardFormat';
import type { ProductMetrics } from './dashboardTypes';

/*
 * SCR-023 핵심 퍼널 · 노출 → 조회 → 가상 구매(ROC-200, Figma 117:2024 · 모바일 123:2472).
 * 단계별 고유 사용자 수를 막대로 그리고, 단계 사이마다 서버 전환율과 이탈 사람 수를 적는다. 값은 응답 값이다.
 *
 * - 노출은 목록에 그려진 상품 기준이다(공통 ADR-044 제안). 조회율이 화면에 실제로 보인 기준보다 낮게 나오므로 데스크톱 설명에 밝힌다.
 *   Figma 설명 셋째 문장("조회 없이 구매한 4명은 따로 셉니다")은 그 사람 수가 응답에 없어 이 문장으로 바꿨다. Figma 모바일 프레임에는
 *   설명이 없지만 같은 기준을 제목 아래 한 줄로 더했다(사용자 결정 2026-11-10). 노출 레이블 보충 설명(title)도 그대로 둔다.
 * - 고유 노출자 0명이면 서버가 impression을 주지 않는다. 그때는 노출 값 "-"와 빈 막대, 노출 → 조회 이탈 자리에 안내를 둔다.
 *   Figma에 이 상태 프레임이 없어 기존 토큰으로 만들었다.
 * - 구매자가 조회자보다 많아도(ADR-050) 이탈은 0명으로 둔다(dashboardFunnel.funnelLost).
 * - Figma의 가상 구매 줄 보조 글 "노출 대비 9.1%"는 표시하지 않기로 했다(docs/adr/2026-11-10-dashboard-funnel-price-position-display.md). 서버 값이 없고, 구매자 ÷ 노출자는 조회 없는 구매 때문에 1을 넘을 수 있어 그리지 않는다.
 */

/**
 * 노출은 목록에 그려진 상품 기준이라 화면에 실제로 보인 기준보다 조회율이 낮게 나온다(공통 ADR-044).
 * 핵심 지표 카드(노출 대비 조회율)와 퍼널 노출 줄이 보충 설명(title)으로 같이 쓴다.
 */
export const IMPRESSION_BASIS_HINT =
  '노출은 목록에 그려진 상품을 기준으로 세요. 화면에 실제로 보였는지는 따지지 않아요.';

export const NO_IMPRESSION_NOTICE = '아직 노출 데이터가 없어요';

/** 가장 많이 빠지는 구간 표시 문구. 빨간 글씨만으로 알리지 않으려고 이탈 줄에 덧붙인다(Figma에 없음). */
export const WORST_DROP_TEXT = '가장 많이 빠지는 구간';

const DROP_LABEL: Record<FunnelDrop['key'], string> = {
  'impression-to-view': '노출에서 상세 조회로',
  'view-to-purchase': '상세 조회에서 가상 구매로',
};

const PANEL_CLASS =
  'flex flex-col gap-2.5 rounded-md border border-line3 bg-surface px-3.5 py-4 xl:gap-3 xl:p-5';

export function CoreFunnelPanel({ metrics }: { metrics: ProductMetrics }) {
  const titleId = useId();
  const funnel = buildFunnel(metrics);
  const impressionDrop = funnel.drops.find((drop) => drop.key === 'impression-to-view');
  const purchaseDrop = funnel.drops.find((drop) => drop.key === 'view-to-purchase');
  const viewSub =
    funnel.impressed !== null && funnel.viewRate !== null
      ? `노출 대비 ${formatRate(funnel.viewRate)}`
      : undefined;

  return (
    <section aria-labelledby={titleId} className={PANEL_CLASS}>
      <h3 id={titleId} className="text-panel text-fg">
        <span className="max-xl:hidden">핵심 퍼널 · 노출 → 조회 → 가상 구매</span>
        <span className="xl:hidden">핵심 퍼널</span>
      </h3>
      <p className="text-caption text-sub max-xl:hidden">
        단계별 고유 사용자 수. 빨간 글씨가 가장 많이 빠지는 구간입니다. 노출은 목록에 그려진 상품
        기준입니다.
      </p>
      {/* Figma 모바일(123:2472)에는 설명 줄이 없지만, 노출 기준(공통 ADR-044)을 화면에 밝히려고 한 줄을 더했다(사용자 결정 2026-11-10). */}
      <p className="text-caption text-sub xl:hidden">노출은 목록에 그려진 상품 기준입니다.</p>
      <ol role="list" className="contents">
        <StageRow
          label="노출"
          hint={IMPRESSION_BASIS_HINT}
          count={funnel.impressed}
          scale={funnel.scale}
          emptyText="노출 데이터 없음"
        />
        {impressionDrop ? (
          <DropRow drop={impressionDrop} />
        ) : (
          <li className="text-caption text-cap">{NO_IMPRESSION_NOTICE}</li>
        )}
        <StageRow label="상세 조회" count={funnel.viewers} scale={funnel.scale} sub={viewSub} />
        {purchaseDrop && <DropRow drop={purchaseDrop} />}
        <StageRow label="가상 구매" isOutcome count={funnel.buyers} scale={funnel.scale} />
      </ol>
    </section>
  );
}

interface StageRowProps {
  label: string;
  /** 레이블 보충 설명(title) */
  hint?: string;
  /** 사람 수. null이면 값이 없다("-"). */
  count: number | null;
  scale: number;
  /** 값이 없을 때 화면 읽기 프로그램으로 알리는 뜻 */
  emptyText?: string;
  /** 데스크톱 값 옆 보조 글 */
  sub?: string;
  /** 마지막 단계(가상 구매). 막대가 point 색이고 데스크톱 레이블이 굵다. */
  isOutcome?: boolean;
}

/** 단계 한 줄. 데스크톱은 레이블·막대·값 한 줄(Figma 117:2027), 모바일은 레이블·값 아래 막대(123:2474). */
function StageRow({ label, hint, count, scale, emptyText, sub, isOutcome }: StageRowProps) {
  const width = count === null || scale <= 0 ? '0%' : percentOf(count, scale);
  return (
    <li
      data-stage={label}
      className="grid grid-cols-[minmax(0,1fr)_auto] gap-y-1 xl:grid-cols-[72px_minmax(0,1fr)_auto] xl:items-center xl:gap-x-2.5 xl:gap-y-0"
    >
      <span
        title={hint}
        className={cx('text-body-sm text-fg', isOutcome && 'xl:text-body-sm-strong')}
      >
        {label}
        <HintForAssistiveTech hint={hint} />
      </span>
      <span className="col-span-2 row-start-2 h-2 overflow-hidden rounded-bar bg-sunk2 xl:col-span-1 xl:col-start-2 xl:row-start-1 xl:h-2.5 xl:rounded-full">
        <span
          data-testid="funnel-fill"
          className={cx(
            'block h-full rounded-bar xl:rounded-[5px]',
            isOutcome ? 'bg-chart-highlight' : 'bg-chart-main',
          )}
          style={{ width }}
        />
      </span>
      <span className="col-start-2 row-start-1 flex items-center gap-x-1 text-body-sm whitespace-nowrap text-fg xl:col-start-3">
        <span className="text-body-sm-strong">
          {count === null ? (
            <>
              <span aria-hidden="true">-</span>
              <span className="sr-only">{emptyText}</span>
            </>
          ) : (
            formatCount(count)
          )}
        </span>
        {sub && <span className="text-caption text-cap max-xl:hidden">{sub}</span>}
      </span>
    </li>
  );
}

/**
 * 단계 사이 이탈 줄 "↓ 전환 27.4% · 이탈 566명". 가장 많이 빠지는 구간은 빨간 글씨(데스크톱은 굵게, 모바일은 굵기 없이)에
 * "· 가장 많이 빠지는 구간" 문구를 더해, 색을 보지 못해도 알 수 있게 한다(WCAG 1.4.1). 문구는 Figma에 없어 보완했다.
 */
function DropRow({ drop }: { drop: FunnelDrop }) {
  return (
    <li
      data-drop={drop.key}
      data-worst={drop.isWorst ? '' : undefined}
      className={cx('text-caption', drop.isWorst ? 'text-err xl:text-body-sm-strong' : 'text-sub')}
    >
      <span className="sr-only">{DROP_LABEL[drop.key]} </span>
      <span aria-hidden="true">↓ </span>전환 {formatRate(drop.rate)} · 이탈 {formatCount(drop.lost)}
      {drop.isWorst && <span> · {WORST_DROP_TEXT}</span>}
    </li>
  );
}

/**
 * 레이블 옆 보충 설명(title)은 마우스를 올려야만 보여 키보드·터치로는 닿지 않는다. 같은 설명을 화면 읽기 프로그램이
 * 레이블과 함께 읽도록 숨은 글로 한 번 더 둔다(화면에는 보이지 않아 모양은 그대로다).
 */
export function HintForAssistiveTech({ hint }: { hint?: string }) {
  if (!hint) return null;
  return <span className="sr-only">. {hint}</span>;
}
