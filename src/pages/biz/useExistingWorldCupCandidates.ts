import { useInfiniteQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { companyWorldCupApi, type CompanyWorldCupCandidate } from '../../api/companyWorldCups';
import { toLoadError } from '../../components/shop/loadError';
import { middleCategoryChips } from '../../components/shop/categoryTree';
import { MAX_KEYWORD_LENGTH } from '../../components/shop/productPaths';
import { useDebouncedValue } from '../../utils/useDebouncedValue';
import { useShopCategories } from '../shop/useShopCategories';
import { companyWorldCupExistingCandidatesQueryKey } from './companyWorldCupQueries';
import type { ExistingCandidatesView } from './companyWorldCupTypes';

/** 검색창 입력이 멈춘 뒤 서버에 찾기까지 기다리는 시간(ms). */
const EXISTING_CANDIDATES_SEARCH_DELAY_MS = 300;

const NO_CANDIDATES: readonly CompanyWorldCupCandidate[] = [];

/**
 * 기업 월드컵 만들기의 기존 상품 후보(약 400개). 검색어·분류로 좁혀 서버에서 한 쪽(20개)씩 받는다.
 * - 검색어는 입력이 멈춘 뒤(EXISTING_CANDIDATES_SEARCH_DELAY_MS) 앞뒤 공백을 지워 서버 keyword로 보낸다. 입력 자체는 바로 보여 준다.
 * - 분류는 장보기와 같은 중분류 칩이다(GET /categories, 서버 categoryId). 분류를 받지 못하면 칩 줄을 두지 않고 검색은 그대로 쓴다.
 * - 검색·분류가 바뀌면 처음 쪽부터 다시 받는다. 이전 조건의 결과를 남겨 두지 않는다.
 * - 이미 고른 후보는 이 목록과 상관없이 폼이 들고 있다(CompanyWorldCupCreatePanel).
 */
export function useExistingWorldCupCandidates(): ExistingCandidatesView {
  const [keywordInput, setKeywordInput] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const keyword = useDebouncedValue(keywordInput.trim(), EXISTING_CANDIDATES_SEARCH_DELAY_MS);
  const { categories } = useShopCategories();

  const query = useInfiniteQuery({
    queryKey: companyWorldCupExistingCandidatesQueryKey(keyword, categoryId),
    queryFn: ({ pageParam, signal }) =>
      companyWorldCupApi.getExistingCandidatesPage(
        { keyword: keyword || undefined, categoryId: categoryId ?? undefined, cursor: pageParam },
        signal,
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });

  const candidates = query.data
    ? [
        ...new Map(
          query.data.pages.flatMap((page) => page.items).map((item) => [item.id, item]),
        ).values(),
      ]
    : NO_CANDIDATES;

  return {
    candidates,
    isLoading: query.isPending,
    error: query.data ? undefined : toLoadError(query.error),
    onRetry: () => void query.refetch(),
    hasMore: query.hasNextPage,
    isLoadingMore: query.isFetchingNextPage,
    loadMoreError: query.isFetchNextPageError ? toLoadError(query.error) : undefined,
    onLoadMore: () => void query.fetchNextPage(),
    keyword: keywordInput,
    onKeywordChange: (value) => setKeywordInput(value.slice(0, MAX_KEYWORD_LENGTH)),
    categories: middleCategoryChips(categories),
    categoryId,
    onCategoryChange: setCategoryId,
  };
}
