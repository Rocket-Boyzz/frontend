import { useQueries, useQueryClient, type Query, type UseQueryResult } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import type { ProductSummary } from '../../components/shop/productTypes';
import { toLoadError } from '../../components/shop/loadError';
import type { LoadError } from '../../components/shop/LoadErrorNotice';
import {
  advanceSectionPlan,
  EMPTY_SECTION_PLAN,
  HOME_SECTION_AUTO_REFETCH_INTERVAL_MS,
  HOME_SECTION_MAX_AUTO_REFETCHES,
  isTransientSectionError,
  sectionPhase,
  visibleSectionIds,
  type ObservedSection,
  type SectionQueryState,
} from './homeSectionPlan';
import { fetchHomeSectionProducts, toHomeSections } from './homeProducts';
import {
  HOME_SECTION_COUNT,
  HOME_SECTION_SIZE,
  resolveHomeSectionTargets,
  shuffleHomeSectionDefinitions,
  type HomeSection,
} from './homeSections';
import { homeSectionQueryKey } from './productQueryKeys';
import { useShopCategories } from './useShopCategories';

interface CombinedSections {
  /** 조회한 후보 순서대로의 상품. 아직 받지 못한 후보는 undefined. 받은 데이터가 같으면 같은 배열이다. */
  productLists: (ProductSummary[] | undefined)[];
  states: SectionQueryState[];
}

/** 조회 결과 중 이 훅이 쓰는 것만 추린다. 일반 값이라 같으면 참조가 같다(combine의 구조 공유). */
function combineSectionResults(results: UseQueryResult<ProductSummary[]>[]): CombinedSections {
  return {
    productLists: results.map((result) => result.data),
    states: results.map(({ status, errorUpdateCount, error }) => ({
      status,
      errorUpdateCount,
      error,
    })),
  };
}

/** 받은 데이터가 없을 때만 다시 받는다(창 포커스·재연결). 받은 섹션은 같은 화면에서 다시 받지 않아 구성이 바뀌지 않는다. */
function refetchOnlyWithoutData(query: Query<ProductSummary[]>): boolean {
  return query.state.data === undefined;
}

/** 받은 데이터 없이 연결 실패·5xx로 실패한 섹션만, 상한 전까지 일정 간격으로 다시 받는다. */
function sectionRefetchInterval(query: Query<ProductSummary[]>): number | false {
  const { data, status, errorUpdateCount, error } = query.state;
  return data === undefined &&
    status === 'error' &&
    errorUpdateCount < HOME_SECTION_MAX_AUTO_REFETCHES &&
    isTransientSectionError(error)
    ? HOME_SECTION_AUTO_REFETCH_INTERVAL_MS
    : false;
}

interface UseHomeSectionsOptions {
  /** 후보를 섞는 난수 함수(0 이상 1 미만). 기본은 Math.random이고 테스트가 고정 값을 넘긴다. 화면이 열릴 때 한 번만 쓴다. */
  random?: () => number;
}

interface HomeSectionsState {
  sections: HomeSection[];
  /**
   * 처음 받는 중. 그릴 섹션의 상품을 하나도 받지 못했고 일부가 아직 처음 받는 중이거나, 분류 목록을 불러오는 중이다. 이때는 홈 전체 자리표시를 그린다.
   * 실패해서 다시 받는 중에는 false이고(오류 안내를 유지한다), 일부만 받았으면 false이며 받지 못한 섹션은 section.isLoading으로 자리표시를 그린다.
   */
  isLoading: boolean;
  /** 분류 목록을 받지 못했거나, 쓸 수 있는 후보를 모두 시도했는데 하나도 받지 못하고 실패했을 때만 있다. */
  error: LoadError | undefined;
  /** 홈 전체 오류에서 "다시 시도". 후보를 처음부터 다시 고른다. */
  retry: () => void;
  /** 그려진 섹션의 상품을 이은 배열(그려지는 카드). 받은 데이터가 같으면 같은 배열이다. 같은 상품이 여러 섹션에 있으면 중복해 들어 있다(노출 훅이 한 건으로 센다). */
  products: readonly ProductSummary[];
}

/**
 * 홈 섹션별 상품 조회. 섹션은 후보 5개(홈 배너와 같은 중분류, homeSections.ts) 중 HOME_SECTION_COUNT(2)개를 무작위로 고른다.
 * 먼저 분류 목록(GET /categories)에서 후보의 네이버 분류 코드로 실제 분류 id를 찾고(찾지 못한 후보는 뺀다),
 * 고른 섹션마다 GET /products?categoryId=…&size=4 로 첫 페이지를 받는다(ROC-192).
 * 분류 목록을 불러오는 동안은 불러오는 중, 받지 못하면 홈 전체 오류다(섹션을 정할 수 없다).
 *
 * 무작위 선택: 후보 순서는 이 훅이 마운트될 때 한 번 섞어 state에 둔다. 홈을 떠났다 다시 들어오면(다시 마운트) 새로 섞는다.
 * 같은 화면에서는 구성이 고정이다(homeSectionPlan.ts). 구성이 바뀌는 때는 데이터가 없는 섹션이 0개 또는 실패로 확정될 때뿐이고,
 * 그때만 아직 쓰지 않은 다음 후보로 바꿔 채운다(되살리지 않는다). 받은 섹션은 창 포커스·재연결로 다시 받지 않는다.
 * 후보가 다 떨어지면 그만큼 섹션이 줄고, 하나도 없으면 홈 빈 상태(모두 0개) 또는 홈 전체 오류(모두 실패)다.
 *
 * 섹션은 사라지지 않는다(ADR 2026-11-09-home-section-random-category). 일부 섹션이 아직 받지 못했거나 실패해 다시 받는 중이면
 * 그 섹션은 section.isLoading으로 자리표시를 유지하고, 오류 안내는 섹션에 따로 두지 않는다. 자동 재조회:
 *  1. 요청 실패: shouldRetryQuery(연결 실패·5xx만 최대 2번 더, 지수 대기)
 *  2. 그래도 연결 실패·5xx로 실패한 섹션: 10초 간격으로 다시 받되 실패가 5번 쌓이면 멈추고 그 후보는 다음 후보로 바꾼다.
 *     숨은 탭에서는 하지 않는다(refetchIntervalInBackground: false). 4xx는 자동 재조회 없이 바로 다음 후보로 바꾼다.
 *  3. 데이터가 없는 섹션은 창 포커스·재연결·화면 다시 진입으로도 다시 받는다.
 */
export function useHomeSections({ random }: UseHomeSectionsOptions = {}): HomeSectionsState {
  const categories = useShopCategories();
  const queryClient = useQueryClient();
  // 마운트 때 한 번 섞는다. random을 나중에 바꿔도 이미 정한 순서는 유지한다.
  const [order] = useState(() => shuffleHomeSectionDefinitions(random));
  const candidates = useMemo(
    () => resolveHomeSectionTargets(categories.categories, order),
    [categories.categories, order],
  );
  const candidatesById = useMemo(
    () => new Map(candidates.map((candidate) => [candidate.categoryId, candidate])),
    [candidates],
  );
  const [plan, setPlan] = useState(EMPTY_SECTION_PLAN);

  // 계획이 조회하기로 한 후보만 받는다. 후보에서 사라진 id는 건너뛴다.
  const queriedIds = useMemo(
    () => plan.touched.filter((id) => candidatesById.has(id)),
    [plan.touched, candidatesById],
  );
  const { productLists, states } = useQueries({
    queries: queriedIds.map((id) => ({
      queryKey: homeSectionQueryKey(id),
      queryFn: () => fetchHomeSectionProducts({ categoryId: id }, HOME_SECTION_SIZE),
      refetchOnWindowFocus: refetchOnlyWithoutData,
      refetchOnReconnect: refetchOnlyWithoutData,
      refetchInterval: sectionRefetchInterval,
      // 숨은 탭에서는 간격 재조회를 하지 않는다(기본값에 기대지 않고 명시한다).
      refetchIntervalInBackground: false,
    })),
    combine: combineSectionResults,
  });

  const observed: Record<number, ObservedSection> = {};
  for (const [index, id] of queriedIds.entries()) {
    observed[id] = {
      phase: sectionPhase(productLists[index], states[index]),
      error: states[index].error ?? undefined,
    };
  }

  // 렌더 중 state 갱신(이전 값에서 파생): 0개·실패로 확정된 후보를 다음 후보로 바꾸고 같은 렌더 안에서 다시 그린다.
  const nextPlan = advanceSectionPlan(
    plan,
    candidates.map((candidate) => candidate.categoryId),
    observed,
    HOME_SECTION_COUNT,
  );
  if (nextPlan !== plan) setPlan(nextPlan);

  const visibleIds = useMemo(() => visibleSectionIds(nextPlan, HOME_SECTION_COUNT), [nextPlan]);
  const productsOf = (id: number) => productLists[queriedIds.indexOf(id)];
  const visibleLists = visibleIds.map(productsOf);
  const sections = toHomeSections(
    visibleIds.flatMap((id) => candidatesById.get(id) ?? []),
    visibleLists,
  );
  // 노출 이벤트 훅의 의존성이라 받은 데이터가 같으면 같은 배열을 쓴다(productLists는 구조 공유로 참조가 유지된다).
  const products = useMemo(
    () => visibleIds.flatMap((id) => productLists[queriedIds.indexOf(id)] ?? []),
    [productLists, visibleIds, queriedIds],
  );

  const hasData = visibleLists.some((list) => list !== undefined);
  const isFirstLoading = visibleIds.some((id) => (observed[id]?.phase ?? 'loading') === 'loading');
  // 쓸 수 있는 후보를 모두 시도해 하나도 받지 못한 실패만 오류다. 0개로라도 받은 후보가 있으면 빈 상태다.
  const hasSettled = nextPlan.touched.some((id) => productsOf(id) !== undefined);
  const lastError = nextPlan.touched.map((id) => nextPlan.errors[id]).find((e) => e !== undefined);

  return {
    sections,
    isLoading: categories.isLoading || (!hasData && isFirstLoading),
    error:
      categories.error ??
      (!hasData && !isFirstLoading && !hasSettled && lastError !== undefined
        ? toLoadError(lastError)
        : undefined),
    retry: () => {
      if (categories.error) categories.retry();
      // 후보를 처음부터 다시 고른다. 받은 데이터가 없는 후보의 조회는 바로 다시 보낸다(남은 실패 상태 때문에 곧바로 실패로 읽히지 않게).
      setPlan(EMPTY_SECTION_PLAN);
      for (const { categoryId } of candidates) {
        const key = homeSectionQueryKey(categoryId);
        if (queryClient.getQueryData(key) === undefined) {
          void queryClient.refetchQueries({ queryKey: key });
        }
      }
    },
    products,
  };
}
