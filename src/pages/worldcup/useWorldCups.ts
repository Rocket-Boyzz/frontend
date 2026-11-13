import { useQuery } from '@tanstack/react-query';
import { worldCupApi, type WorldCupListItem } from '../../api/worldCups';
import type { LoadError } from '../../components/shop/LoadErrorNotice';
import { toLoadError } from '../../components/shop/loadError';

/** 월드컵 목록 조회 키. 로그아웃·만료하면 clearQueriesOnSignOut이 다른 캐시와 함께 비운다. */
export const WORLD_CUPS_QUERY_KEY = ['worldcups', 'list'] as const;

const NO_WORLD_CUPS: readonly WorldCupListItem[] = [];

interface WorldCups {
  /** 참여할 수 있는 월드컵. 불러오는 중이거나 실패했으면 빈 목록이다. */
  worldCups: readonly WorldCupListItem[];
  /** 처음 불러오는 중. */
  isLoading: boolean;
  /** 받은 목록이 없을 때의 조회 실패. */
  error: LoadError | undefined;
  retry: () => void;
}

/** 상품 월드컵 목록(ROC-271). 데이터는 worldCupApi(/api/v1)에서 받는다. */
export function useWorldCups(): WorldCups {
  const query = useQuery({
    queryKey: WORLD_CUPS_QUERY_KEY,
    queryFn: ({ signal }) => worldCupApi.getWorldCups(signal),
  });

  return {
    worldCups: query.data ?? NO_WORLD_CUPS,
    isLoading: query.isPending,
    error: query.data ? undefined : toLoadError(query.error),
    retry: () => void query.refetch(),
  };
}
