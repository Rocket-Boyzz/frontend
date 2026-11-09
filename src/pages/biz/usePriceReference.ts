import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { categoryPriceStatsQueryKey, getCategoryPriceStats } from '../../api/categories';
import { toPriceReferenceErrorState, toPriceReferenceState } from './priceReferenceText';
import type { PriceReferenceState, PriceStatsResponse } from './productCreateTypes';

const IDLE: PriceReferenceState = { status: 'idle' };
const LOADING: PriceReferenceState = { status: 'loading' };

/** 가격 참고 조회 상태를 화면 상태로 바꾼다. 소분류를 고르기 전이면 idle이다. */
function toPriceReferenceOf(
  subCategoryId: number | null,
  query: UseQueryResult<PriceStatsResponse>,
): PriceReferenceState {
  if (subCategoryId === null) return IDLE;
  if (query.isError) return toPriceReferenceErrorState(query.error);
  if (query.isPending) return LOADING;
  return toPriceReferenceState(query.data);
}

/**
 * 고른 소분류의 가격 참고(GET /categories/{id}/price-stats). 상품 생성 도우미(SCR-019)와 반려 상품 재요청(SCR-022)이 함께 쓴다.
 * 소분류를 고르기 전에는 조회하지 않는다. 고른 소분류에서 계산할 수 있어 상태로 따로 두지 않는다.
 * 가격은 100g(ml)당 중앙값·25~75% 범위다(frontend ADR 2026-11-03-price-stats-median-fields).
 */
export function usePriceReference(subCategoryId: number | null) {
  const query = useQuery({
    queryKey: categoryPriceStatsQueryKey(subCategoryId ?? 0),
    queryFn: () => getCategoryPriceStats(subCategoryId as number),
    enabled: subCategoryId !== null,
  });
  return {
    priceReference: toPriceReferenceOf(subCategoryId, query),
    retry: () => void query.refetch(),
  };
}
