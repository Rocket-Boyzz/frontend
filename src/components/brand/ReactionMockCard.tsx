import { cx } from '../ui/classNames';

export interface ReactionMockKpi {
  label: string;
  value: string;
}

export interface ReactionMockCardProps {
  productName: string;
  /** 상품 이름 아래 설명. 예: "테스트 3주차 · 20대 여성 반응 높음" */
  summary: string;
  kpis: readonly [ReactionMockKpi, ReactionMockKpi, ReactionMockKpi];
  /** 바깥 너비·그림자 같은 배치용 클래스. */
  className?: string;
}

/** 예시 차트 막대 높이(px). Figma 두 곳(204:167, 208:3098)이 같은 값이다. 마지막 막대만 point 색. */
const CHART_BAR_HEIGHTS = [
  'h-5.5',
  'h-7.5',
  'h-6.5',
  'h-9.5',
  'h-8.5',
  'h-11.5',
  'h-10.5',
  'h-13.5',
  'h-12.5',
  'h-16',
];

/**
 * 반응 대시보드를 닮은 예시 카드(장식).
 * Figma Auth Panel/Pro Role=기업의 mock(204:150)과 랜딩 기업 소개 띠의 mock(208:3081)이 같은 구조라 함께 쓴다.
 * 실제 데이터가 아니라 화면 소개용 예시라서 화면 읽기 프로그램에서는 숨긴다.
 */
export function ReactionMockCard({ productName, summary, kpis, className }: ReactionMockCardProps) {
  return (
    <div
      aria-hidden="true"
      className={cx('flex flex-col gap-4 rounded-2xl bg-surface p-5 shadow-mock', className)}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-body-strong text-fg">{productName}</p>
          <p className="text-caption text-cap">{summary}</p>
        </div>
        <span className="shrink-0 rounded-full bg-ok-tint px-2.5 py-1 text-badge text-ok">
          출시 검토 권장
        </span>
      </div>
      <div className="flex gap-3">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="flex min-w-0 flex-1 flex-col gap-1 rounded-tile bg-sunk p-3"
          >
            <p className="text-caption text-sub">{kpi.label}</p>
            <p className="text-price text-fg">{kpi.value}</p>
          </div>
        ))}
      </div>
      <div className="flex items-end justify-between">
        {CHART_BAR_HEIGHTS.map((heightClass, index) => (
          <span
            key={heightClass}
            className={cx(
              'w-7.5 shrink-0 rounded-t-bar',
              heightClass,
              index === CHART_BAR_HEIGHTS.length - 1 ? 'bg-point' : 'bg-tint2',
            )}
          />
        ))}
      </div>
      <p className="text-caption text-cap">주별 가상 구매 추이 · 예시 데이터</p>
    </div>
  );
}
