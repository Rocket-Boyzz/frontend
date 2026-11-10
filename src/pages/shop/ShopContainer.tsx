import { useInfiniteQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { toApiError } from '../../api/apiError';
import { getProducts } from '../../api/products';
import {
  middleCategoryChips,
  middleCategoryIdOf,
  subcategoryChips,
  subcategoryIdOf,
} from '../../components/shop/categoryTree';
import { toLoadError } from '../../components/shop/loadError';
import { parseShopSearch, shopSearchPath } from '../../components/shop/productPaths';
import { useImpressionEvents } from '../../events/useImpressionEvents';
import { productListQueryKey } from './productQueryKeys';
import { ShopPage } from './ShopPage';
import { useShopCategories } from './useShopCategories';

/** 노출 보낸 기록의 화면 이름(ROC-76). 서버로 보내지 않는다. */
const SHOP_IMPRESSION_SCREEN = 'shop';

/**
 * SCR-006 장보기 조회 연동(ROC-32). GET /products를 cursor로 이어 받아 ShopPage에 넘긴다.
 * size는 보내지 않고 서버 기본값(20)을 쓴다. 전체 상품 수는 응답에 없어 넘기지 않는다.
 *
 * 검색·분류 조건(ROC-35)은 주소 쿼리(`/shop?categoryId=…&keyword=…`)가 원본이다. 헤더 검색창·카테고리 메뉴·홈 배너가 같은 주소로 들어온다.
 * 이 화면은 쿼리를 읽어 분류 칩·제목에 반영하고, 칩을 누르면 쿼리를 바꾼다. 같은 조건을 GET /products에 넘긴다.
 * 중분류 id를 그대로 넘기면 하위 분류 상품까지 서버가 찾는다(backend ROC-125). 조건이 바뀌면 조회 키가 달라 새로 조회한다.
 * 분류 목록은 GET /categories(useShopCategories, ROC-36)다. 분류를 불러오는 중이거나 실패해도 상품 목록은 따로 조회한다.
 * 소분류 패널(ROC-232)은 고른 중분류의 소분류를 GET /categories에서 묶어 보여 준다. 소분류도 같은 주소 쿼리를 쓴다:
 * 패널에서 소분류를 고르면 categoryId가 그 소분류 id가 된다. 검색어는 유지한다.
 * 노출(impression) 이벤트(ROC-76): 목록에 그려진 상품 카드를 useImpressionEvents로 센다. 분류·소분류·검색 결과도 이 컨테이너가 처리하므로
 * 같은 훅으로 세고, 조건(categoryId·keyword)이 바뀌면 다시 센다. 더 보기로 붙은 상품만 추가로 보낸다.
 * 내려간 상품이 섞여 400 INVALID_EVENT가 나면 이벤트 전송 모듈이 그 이벤트만 버리고 나머지를 다시 보낸다(화면은 처리하지 않는다).
 */
export function ShopContainer() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { categoryId, keyword } = parseShopSearch(searchParams);
  const {
    categories,
    isLoading: isCategoriesLoading,
    error: categoriesError,
    retry: retryCategories,
  } = useShopCategories();
  const categoryLoad = {
    isLoading: isCategoriesLoading,
    error: categoriesError,
    onRetry: retryCategories,
  };
  const [isCategoryMenuOpen, setIsCategoryMenuOpen] = useState(false);

  const query = useInfiniteQuery({
    queryKey: productListQueryKey({ categoryId, keyword }),
    // 더 보기(cursor)도 같은 조건을 유지한다. 비어 있는 조건은 보내지 않는다.
    queryFn: ({ pageParam }) =>
      getProducts({
        ...(categoryId !== null && { categoryId }),
        ...(keyword && { keyword }),
        ...(pageParam && { cursor: pageParam }),
      }),
    // 첫 페이지는 cursor 없이 부른다. nextCursor가 null이면 다음 페이지가 없다.
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });

  // 칩에 표시할 중분류(소분류로 들어오면 부모). 패널은 이 중분류의 소분류를 보여 주고, 주소가 소분류면 그것을 고른 소분류로 표시한다.
  const middleCategoryId =
    categoryId === null ? null : (middleCategoryIdOf(categories, categoryId) ?? null);

  // 노출 훅의 의존성이라 받은 데이터가 같으면 같은 배열을 쓴다.
  const products = useMemo(
    () => query.data?.pages.flatMap((page) => page.items) ?? [],
    [query.data],
  );
  // 그려진 카드의 노출(ROC-76). 분류·소분류·검색어 조건을 같은 목록 조건으로 센다. 불러오는 중·오류·빈 결과는 products가 비어 보내지 않는다.
  useImpressionEvents({
    screen: SHOP_IMPRESSION_SCREEN,
    condition: { categoryId, keyword },
    products,
  });
  // 화면 전체 오류는 받은 목록이 없을 때만 보인다. 더 보기·다시 조회(창 포커스 등)가 실패해도 받은 목록은 그대로 둔다.
  const error = query.data ? undefined : toLoadError(query.error);

  // 분류 칩을 눌러도 검색어는 유지한다. 칩이 아닌 소분류로 들어온 경우 부모 중분류 칩을 고른 것으로 보여 준다.
  function handleSelectCategory(nextCategoryId: number | null) {
    void navigate(shopSearchPath({ categoryId: nextCategoryId, keyword }));
  }

  function handleSelectSubcategory(subcategoryId: number) {
    void navigate(shopSearchPath({ categoryId: subcategoryId, keyword }));
  }

  function handleLoadMore() {
    // 실패하면 다음 페이지가 그대로 남아 '상품 더 보기' 버튼이 다시 보이고, 누르면 다시 부른다.
    // ShopPage에 목록 아래 오류 자리가 없어 실패 사실은 코드만 남긴다.
    void query.fetchNextPage().then((result) => {
      if (result.isFetchNextPageError) {
        console.warn('[shop] 다음 상품 목록을 불러오지 못했습니다.', toApiError(result.error).code);
      }
    });
  }

  return (
    <ShopPage
      categories={middleCategoryChips(categories)}
      selectedCategoryId={middleCategoryId ?? categoryId}
      onSelectCategory={handleSelectCategory}
      subcategories={subcategoryChips(categories, middleCategoryId)}
      selectedSubcategoryId={subcategoryIdOf(categories, categoryId)}
      onSelectSubcategory={handleSelectSubcategory}
      keyword={keyword}
      categoryItems={categories}
      categoryLoad={categoryLoad}
      isCategoryMenuOpen={isCategoryMenuOpen}
      onOpenCategoryMenu={() => setIsCategoryMenuOpen(true)}
      onCloseCategoryMenu={() => setIsCategoryMenuOpen(false)}
      products={products}
      isLoading={query.isPending}
      error={error}
      onRetry={() => void query.refetch()}
      hasMore={query.hasNextPage}
      isLoadingMore={query.isFetchingNextPage}
      onLoadMore={handleLoadMore}
    />
  );
}
