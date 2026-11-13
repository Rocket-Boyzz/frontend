import { formatWinRate } from '../../api/worldCupRanking';
import type { WorldCupRankingItem } from '../../api/worldCups';
import { ProductImage } from '../shop/ProductImage';
import { Skeleton } from '../ui';
import { cx } from '../ui/classNames';
import { WORLD_CUP_CANDIDATE_COUNT } from '../../api/companyWorldCupRules';

/** 줄 틀(Figma 상품 월드컵 · 결과 (우승 · 랭킹) 719:4017의 row): 위 구분선 border/subtle, 위아래 10, 칸 간격 12. */
const ROW_CLASS = 'flex items-center gap-3 border-t border-line3 py-2.5';

/** 우승 횟수가 있는 1위만 강조한다(chart/highlight). 아무도 우승하지 않았으면 1위도 강조하지 않는다. */
function isLeader({ rank, winCount }: WorldCupRankingItem): boolean {
  return rank === 1 && winCount > 0;
}

function RankingRow({ item }: { item: WorldCupRankingItem }) {
  return (
    <li className={ROW_CLASS}>
      <span
        className={cx(
          'w-5 shrink-0 text-center text-body-strong',
          isLeader(item) ? 'text-primary-ink' : 'text-fg2',
        )}
      >
        {item.rank}
      </span>
      <ProductImage imageUrl={item.product.imageUrl} alt="" size="S" className="size-12 shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <p className="text-body-strong break-words text-fg">{item.product.name}</p>
        {/* 막대는 우승 비율(전체 100%)이다. 같은 값이 오른쪽 글자로 있어 화면 읽기 프로그램에는 숨긴다. */}
        <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-sunk">
          <div
            className={cx(
              'h-full rounded-full',
              isLeader(item) ? 'bg-chart-highlight' : 'bg-chart-main',
            )}
            style={{
              width: `${item.winRate}%`,
              minWidth: item.winCount > 0 ? '0.375rem' : undefined,
            }}
          />
        </div>
      </div>
      <div className="flex w-16 shrink-0 flex-col items-end">
        <span className="text-body-strong text-fg">우승 {item.winCount}회</span>
        <span className="text-caption text-cap">{formatWinRate(item.winRate)}</span>
      </div>
    </li>
  );
}

/**
 * 월드컵 우승 랭킹의 줄들. 소비자 우승 결과 화면과 기업 월드컵 목록이 함께 쓴다(공통 ADR-070 결정 12).
 * 후보 8개를 모두 보이고(0회 포함), 순서는 서버가 준 대로다(우승 횟수 내림차순, 같으면 상품 이름 순).
 * 상품에는 브랜드·회사명·상품 유형이 없다(BR-003).
 */
export function WorldCupRankingRows({ items }: { items: readonly WorldCupRankingItem[] }) {
  return (
    <ol>
      {items.map((item) => (
        <RankingRow key={item.product.id} item={item} />
      ))}
    </ol>
  );
}

/** 랭킹 줄 자리표시(후보 8개 분). 설명은 부르는 쪽이 SkeletonGroup으로 감싸 알린다. */
export function WorldCupRankingRowsSkeleton() {
  return (
    <div>
      {Array.from({ length: WORLD_CUP_CANDIDATE_COUNT }, (_, index) => (
        <div key={index} className={ROW_CLASS}>
          <Skeleton className="h-4 w-5 shrink-0" />
          <Skeleton className="size-12 shrink-0" />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-1.5 w-full" />
          </div>
          <div className="flex w-16 shrink-0 flex-col items-end gap-0.5">
            <Skeleton className="h-4 w-12" />
            <Skeleton className="h-3 w-8" />
          </div>
        </div>
      ))}
    </div>
  );
}
