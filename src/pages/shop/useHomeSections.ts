import { useQueries } from '@tanstack/react-query';
import { toLoadError } from '../../components/shop/loadError';
import type { LoadError } from '../../components/shop/LoadErrorNotice';
import { fetchHomeSectionProducts, toHomeSections } from './homeProducts';
import { HOME_SECTION_DEFINITIONS, HOME_SECTION_SIZE, type HomeSection } from './homeSections';
import { homeSectionQueryKey } from './productQueryKeys';

interface HomeSectionsState {
  sections: HomeSection[];
  isLoading: boolean;
  /** 받은 섹션이 하나도 없고 조회가 실패했을 때만 있다. */
  error: LoadError | undefined;
  retry: () => void;
}

/**
 * 홈 섹션별 상품 조회. 섹션마다 분류 하나로 조회한다(ROC-192에서 fetchHomeSectionProducts만 API 호출로 바꾼다).
 * 일부 섹션만 실패하면 받은 섹션은 그대로 보여 주고, 하나도 받지 못했을 때만 화면 전체 오류로 본다.
 */
export function useHomeSections(): HomeSectionsState {
  const results = useQueries({
    queries: HOME_SECTION_DEFINITIONS.map(({ categoryId }) => ({
      queryKey: homeSectionQueryKey(categoryId),
      queryFn: () => fetchHomeSectionProducts(categoryId, HOME_SECTION_SIZE),
    })),
  });

  const sections = toHomeSections(results.map((result) => result.data ?? []));
  const isLoading = results.some((result) => result.isPending);
  const failed = results.filter((result) => result.isError);
  const hasData = results.some((result) => result.data !== undefined);

  return {
    sections,
    isLoading,
    error: hasData ? undefined : toLoadError(failed[0]?.error),
    retry: () => {
      for (const result of failed) void result.refetch();
    },
  };
}
