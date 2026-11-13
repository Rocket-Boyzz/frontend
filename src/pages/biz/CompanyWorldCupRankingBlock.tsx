import { useQuery } from '@tanstack/react-query';
import { companyWorldCupApi } from '../../api/companyWorldCups';
import { LoadErrorNotice } from '../../components/shop/LoadErrorNotice';
import { toLoadError } from '../../components/shop/loadError';
import { Skeleton, SkeletonGroup } from '../../components/ui';
import { formatRankingSummary } from '../../api/worldCupRanking';
import {
  WorldCupRankingRows,
  WorldCupRankingRowsSkeleton,
} from '../../components/worldcup/WorldCupRankingRows';
import { companyWorldCupRankingQueryKey } from './companyWorldCupQueries';

/**
 * 기업 월드컵 한 건의 우승 랭킹(Figma 상품 월드컵 만들기 (기업) · 랭킹 보기 721:5736, 불러오는 중 721:5930, 불러오기 실패 721:6109).
 * 등록된 월드컵 행의 "랭킹 보기"를 누르면 행 아래에 펼쳐지고, 이때 처음 받는다. 내린 월드컵도 모인 결과가 랭킹에 계속 포함된다(공통 ADR-070 결정 8).
 * 후보 8개를 우승 횟수 내림차순(같으면 상품 이름 순)으로 모두 보인다.
 */
export function CompanyWorldCupRankingBlock({
  worldCupId,
  id,
}: {
  worldCupId: string;
  /** 펼치는 버튼의 aria-controls가 가리키는 id. */
  id: string;
}) {
  const query = useQuery({
    queryKey: companyWorldCupRankingQueryKey(worldCupId),
    queryFn: ({ signal }) => companyWorldCupApi.getRanking(worldCupId, signal),
  });
  const error = query.data ? undefined : toLoadError(query.error);

  function renderBody() {
    if (error) {
      return (
        <LoadErrorNotice
          error={{ title: '우승 랭킹을 불러오지 못했어요', ...error }}
          onRetry={() => void query.refetch()}
        />
      );
    }
    if (!query.data) {
      return (
        <SkeletonGroup label="우승 랭킹을 불러오는 중">
          <WorldCupRankingRowsSkeleton />
        </SkeletonGroup>
      );
    }
    return <WorldCupRankingRows items={query.data.items} />;
  }

  return (
    <div id={id}>
      <div className="flex items-center justify-between gap-3 pt-3 pb-2">
        <h3 className="text-body-sm-strong text-fg">우승 랭킹</h3>
        {query.data && <p className="text-caption text-cap">{formatRankingSummary(query.data)}</p>}
        {!query.data && !error && <Skeleton className="h-3 w-24" />}
      </div>
      {renderBody()}
    </div>
  );
}
