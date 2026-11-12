import { useQuery } from '@tanstack/react-query';
import { useCallback, useRef, useState } from 'react';
import { deliverWorldCupResult } from '../../api/worldCupResultDelivery';
import { worldCupApi, type WorldCupRanking, type WorldCupResult } from '../../api/worldCups';
import type { LoadError } from '../../components/shop/LoadErrorNotice';
import { toLoadError } from '../../components/shop/loadError';
import { createUuidV4 } from '../../utils/uuid';

interface WorldCupResultState {
  /** 우승 결과를 보내고 우승 랭킹을 받는다. 판마다(결승을 마칠 때) 한 번만 부른다. */
  submit: (winnerProductId: string) => void;
  ranking: WorldCupRanking | undefined;
  /** 랭킹을 받는 중. 결과를 보내는 첫 요청이 끝날 때까지 기다린 뒤 받으므로 그 시간도 포함한다. */
  isRankingLoading: boolean;
  rankingError: LoadError | undefined;
  retryRanking: () => void;
}

/**
 * 월드컵 한 판의 우승 결과 제출과 랭킹 조회(공통 ADR-070, 결정 2·12).
 * - 결승을 마친 판마다 우승 상품 1건을 보낸다. id는 브라우저가 만든다. 실패하면 3번 다시 보내고 임시 큐에 둔다(worldCupResultDelivery).
 *   화면은 전송을 기다리지 않는다.
 * - 랭킹은 결과를 보내는 첫 요청이 끝난 뒤 받아, 방금 끝낸 판이 포함된다. 보내지 못했어도 랭킹은 그대로 보인다.
 * 판(WorldCupPlay)마다 새로 만들어지는 컴포넌트에서 쓴다. 다시 하기를 하면 상태가 처음으로 돌아간다.
 */
export function useWorldCupResult(worldCupId: string): WorldCupResultState {
  const [result, setResult] = useState<WorldCupResult | undefined>();
  const firstAttemptRef = useRef<Promise<void>>(Promise.resolve());

  const query = useQuery({
    // 판마다 결과 id가 달라 다른 키다. 같은 월드컵을 다시 해도 지난 랭킹을 쓰지 않는다.
    queryKey: ['worldcups', 'ranking', worldCupId, result?.id],
    queryFn: async ({ signal }) => {
      await firstAttemptRef.current;
      return worldCupApi.getRanking(worldCupId, signal);
    },
    enabled: result !== undefined,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  const submit = useCallback(
    (winnerProductId: string) => {
      const next: WorldCupResult = {
        id: createUuidV4(),
        winnerProductId,
        occurredAt: new Date().toISOString(),
      };
      // 전송은 기다리지 않는다. 랭킹 조회만 첫 요청이 끝나길 기다린다.
      firstAttemptRef.current = deliverWorldCupResult(worldCupId, next).firstAttempt;
      setResult(next);
    },
    [worldCupId],
  );

  return {
    submit,
    ranking: query.data,
    isRankingLoading: result === undefined || query.isPending,
    rankingError: query.data ? undefined : toLoadError(query.error),
    retryRanking: () => void query.refetch(),
  };
}
