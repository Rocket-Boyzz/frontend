import { useQueries } from '@tanstack/react-query';
import { toLoadError } from '../../components/shop/loadError';
import type { LoadError } from '../../components/shop/LoadErrorNotice';
import { fetchHomeSectionProducts, toHomeSections } from './homeProducts';
import { HOME_SECTION_SIZE, resolveHomeSectionTargets, type HomeSection } from './homeSections';
import { homeSectionQueryKey } from './productQueryKeys';
import { useShopCategories } from './useShopCategories';

interface HomeSectionsState {
  sections: HomeSection[];
  /** 분류 목록 또는 섹션 상품을 불러오는 중. */
  isLoading: boolean;
  /** 분류 목록을 받지 못했거나, 받은 섹션이 하나도 없고 조회가 실패했을 때만 있다. */
  error: LoadError | undefined;
  retry: () => void;
}

/**
 * 홈 섹션별 상품 조회. 섹션은 네이버 분류 코드로 정의돼 있어(homeSections.ts) 먼저 분류 목록(GET /categories)에서 실제 분류 id를 찾고,
 * 찾은 섹션마다 분류 하나로 상품을 조회한다(ROC-192에서 fetchHomeSectionProducts만 API 호출로 바꾼다).
 * 분류 목록을 불러오는 동안은 불러오는 중, 받지 못하면 홈 전체 오류다(섹션을 정할 수 없다). 목록에서 코드를 찾지 못한 섹션은 그리지 않는다.
 * 일부 섹션만 실패하면 받은 섹션은 그대로 보여 주고, 하나도 받지 못했을 때만 화면 전체 오류로 본다.
 */
export function useHomeSections(): HomeSectionsState {
  const categories = useShopCategories();
  const targets = resolveHomeSectionTargets(categories.categories);
  const results = useQueries({
    queries: targets.map((target) => ({
      queryKey: homeSectionQueryKey(target.categoryId),
      queryFn: () => fetchHomeSectionProducts(target, HOME_SECTION_SIZE),
    })),
  });

  const sections = toHomeSections(
    targets,
    results.map((result) => result.data ?? []),
  );
  const isLoading = categories.isLoading || results.some((result) => result.isPending);
  const failed = results.filter((result) => result.isError);
  const hasData = results.some((result) => result.data !== undefined);

  return {
    sections,
    isLoading,
    error: categories.error ?? (hasData ? undefined : toLoadError(failed[0]?.error)),
    retry: () => {
      if (categories.error) categories.retry();
      for (const result of failed) void result.refetch();
    },
  };
}
