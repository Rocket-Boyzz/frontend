import { useInfiniteQuery } from '@tanstack/react-query';
import { useState } from 'react';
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
import { productListQueryKey } from './productQueryKeys';
import { ShopPage } from './ShopPage';
import { useShopCategories } from './useShopCategories';

/**
 * SCR-006 장보기 조회 연동(ROC-32). GET /products를 cursor로 이어 받아 ShopPage에 넘긴다.
 * size는 보내지 않고 서버 기본값(20)을 쓴다. 전체 상품 수는 응답에 없어 넘기지 않는다.
 *
 * 검색·분류 조건(ROC-35)은 주소 쿼리(`/shop?categoryId=…&keyword=…`)가 원본이다. 헤더 검색창·카테고리 메뉴·홈 배너가 같은 주소로 들어온다.
 * 이 화면은 쿼리를 읽어 분류 칩·제목에 반영하고, 칩을 누르면 쿼리를 바꾼다. 같은 조건을 GET /products에 넘긴다.
 * 중분류 id를 그대로 넘기면 하위 분류 상품까지 서버가 찾는다(backend ROC-125). 조건이 바뀌면 조회 키가 달라 새로 조회한다.
 * 분류 목록은 GET /categories(useShopCategories, ROC-36)다. 분류를 불러오는 중이거나 실패해도 상품 목록은 따로 조회한다.
 * 소분류 칩 줄(ROC-232)은 고른 중분류의 소분류를 GET /categories에서 묶어 보여 준다. 소분류 칩도 같은 주소 쿼리를 쓴다:
 * 소분류를 고르면 categoryId가 그 소분류 id가 되고, 소분류 줄의 '전체'는 중분류 id로 돌아간다. 검색어는 유지한다.
 * 노출(impression) 이벤트는 ROC-76.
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

  // 칩에 표시할 중분류(소분류로 들어오면 부모). 소분류 줄은 이 중분류의 소분류를 보여 주고, 주소가 소분류면 그것을 고른 칩으로 표시한다.
  const middleCategoryId =
    categoryId === null ? null : (middleCategoryIdOf(categories, categoryId) ?? null);

  const products = query.data?.pages.flatMap((page) => page.items) ?? [];
  // 화면 전체 오류는 받은 목록이 없을 때만 보인다. 더 보기·다시 조회(창 포커스 등)가 실패해도 받은 목록은 그대로 둔다.
  const error = query.data ? undefined : toLoadError(query.error);

  // 분류 칩을 눌러도 검색어는 유지한다. 칩이 아닌 소분류로 들어온 경우 부모 중분류 칩을 고른 것으로 보여 준다.
  function handleSelectCategory(nextCategoryId: number | null) {
    void navigate(shopSearchPath({ categoryId: nextCategoryId, keyword }));
  }

  // 소분류 줄의 '전체'(null)는 중분류 전체로 돌아간다. 중분류를 알 수 없으면 줄이 없어 호출되지 않는다.
  function handleSelectSubcategory(subcategoryId: number | null) {
    void navigate(shopSearchPath({ categoryId: subcategoryId ?? middleCategoryId, keyword }));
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
