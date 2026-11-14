import { useQuery } from '@tanstack/react-query';
import type { ApiError } from '../../api/apiError';
import {
  fetchVirtualOrderSummary,
  VIRTUAL_ORDER_SUMMARY_QUERY_KEY,
  type VirtualOrderSummary,
} from '../../api/virtualOrderSummary';
import { toLoadError } from '../../components/shop/loadError';
import type { LoadError } from '../../components/shop/LoadErrorNotice';

export interface VirtualOrderSummaryState {
  summary: VirtualOrderSummary | undefined;
  isLoading: boolean;
  /** 받은 합계가 없을 때의 조회 실패. 받은 뒤의 다시 조회 실패는 이전 값을 그대로 두고 여기에 넣지 않는다. */
  error: LoadError | undefined;
  retry: () => void;
}

/**
 * SCR-011 지킨 돈(GET /virtual-orders/summary 잠정 계약, ROC-339). 주문 목록과 따로 조회해, 합계 오류가 주문 목록을 막지 않는다.
 * 첫 조회는 화면을 열 때마다 다시 한다(기본 staleTime 0). 가상 주문이 완료되면 주문 쿼리 뿌리가 무효화되며 합계도 다시 조회된다
 * (VIRTUAL_ORDER_SUMMARY_QUERY_KEY가 그 뿌리 아래에 있다). 다시 조회하는 동안에는 이전 값을 보인다.
 */
export function useVirtualOrderSummary(): VirtualOrderSummaryState {
  const query = useQuery<VirtualOrderSummary, ApiError>({
    queryKey: VIRTUAL_ORDER_SUMMARY_QUERY_KEY,
    queryFn: fetchVirtualOrderSummary,
  });

  return {
    summary: query.data,
    isLoading: query.isPending,
    error: query.data ? undefined : toLoadError(query.error),
    retry: () => void query.refetch(),
  };
}
