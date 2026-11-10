import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { toApiError } from '../../api/apiError';
import { worldCupApi, type WorldCupDetail, type WorldCupPick } from '../../api/worldCups';
import type { LoadError } from '../../components/shop/LoadErrorNotice';
import { toLoadError } from '../../components/shop/loadError';

/**
 * 한 판의 조회 키. playId가 바뀌면(다시 하기) 다른 키라 새 대진을 받는다.
 * 같은 판을 다시 열 때 지난 대진을 쓰지 않도록 화면을 떠나면 캐시를 바로 버린다(gcTime 0).
 */
function worldCupPlayQueryKey(worldCupId: string, playId: number) {
  return ['worldcups', 'play', worldCupId, playId] as const;
}

interface WorldCupPlay {
  worldCup: WorldCupDetail | undefined;
  /** 이번 판의 대진을 받는 중. 다시 하기로 새 대진을 받을 때도 true. */
  isLoading: boolean;
  error: LoadError | undefined;
  /** 요청한 월드컵이 없음(404). */
  isNotFound: boolean;
  /** 이번 판을 구분하는 값. 다시 하기마다 바뀐다. 진행 상태를 이 값으로 새로 만든다. */
  playId: number;
  retry: () => void;
  /** 같은 월드컵을 새 대진으로 다시 한다. */
  restart: () => void;
  /** 경기 결과 제출. 실패해도 진행을 멈추지 않는다(화면에 알리지 않는다). */
  submitPick: (pick: WorldCupPick) => void;
}

/** 월드컵 한 판의 대진 조회와 선택 제출(ROC-271). 데이터는 worldCupApi(지금은 목업)에서 받는다. */
export function useWorldCupPlay(worldCupId: string): WorldCupPlay {
  const [playId, setPlayId] = useState(0);
  const query = useQuery({
    queryKey: worldCupPlayQueryKey(worldCupId, playId),
    queryFn: ({ signal }) => worldCupApi.getWorldCup(worldCupId, signal),
    // 한 판 동안 대진이 바뀌면 안 된다. 창 포커스·재연결로 다시 받지 않는다.
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const { mutate } = useMutation({
    mutationFn: (pick: WorldCupPick) => worldCupApi.submitPick(pick),
  });

  const isNotFound = query.error !== null && toApiError(query.error).status === 404;

  return {
    worldCup: query.data,
    isLoading: query.isPending,
    error: query.data || isNotFound ? undefined : toLoadError(query.error),
    isNotFound,
    playId,
    retry: () => void query.refetch(),
    restart: () => setPlayId((current) => current + 1),
    submitPick: mutate,
  };
}
