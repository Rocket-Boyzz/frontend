import { useId } from 'react';
import { LoadErrorNotice, type LoadError } from '../../components/shop/LoadErrorNotice';
import { Skeleton, SkeletonGroup } from '../../components/ui';
import { formatRankingSummary } from '../../api/worldCupRanking';
import {
  WorldCupRankingRows,
  WorldCupRankingRowsSkeleton,
} from '../../components/worldcup/WorldCupRankingRows';
import type { WorldCupRanking } from '../../api/worldCups';

export interface WorldCupRankingPanelProps {
  ranking?: WorldCupRanking;
  isLoading: boolean;
  error?: LoadError;
  onRetry?: () => void;
}

/**
 * 우승 결과 화면의 우승 랭킹(Figma 상품 월드컵 · 결과 (우승 · 랭킹) 719:4017 데스크톱·719:4387 모바일).
 * 불러오는 중(719:4170·719:4536)과 불러오기 실패(719:4309·719:4671)는 우승 결과·버튼을 그대로 두고 이 영역만 바뀐다.
 * 카드는 등록된 월드컵 패널과 같은 틀(흰 바탕, border/default, radius/md)이고, 데스크톱은 가운데 600, 모바일은 너비를 채운다.
 */
export function WorldCupRankingPanel({
  ranking,
  isLoading,
  error,
  onRetry,
}: WorldCupRankingPanelProps) {
  const titleId = useId();

  function renderBody() {
    if (error) {
      return (
        <LoadErrorNotice
          error={{ title: '우승 랭킹을 불러오지 못했어요', ...error }}
          onRetry={onRetry}
        />
      );
    }
    if (isLoading || !ranking) {
      return (
        <SkeletonGroup label="우승 랭킹을 불러오는 중">
          <WorldCupRankingRowsSkeleton />
        </SkeletonGroup>
      );
    }
    return <WorldCupRankingRows items={ranking.items} />;
  }

  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-3 rounded-md border border-line bg-surface p-4 xl:mx-auto xl:w-150 xl:p-5"
    >
      <div className="flex flex-col gap-0.5">
        <h2 id={titleId} className="text-panel text-fg">
          우승 랭킹
        </h2>
        {ranking && !error && (
          <p className="text-caption text-cap">{formatRankingSummary(ranking)}</p>
        )}
        {isLoading && !error && <Skeleton className="h-3 w-40" />}
      </div>
      {renderBody()}
    </section>
  );
}
