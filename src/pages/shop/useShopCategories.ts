import { useQuery } from '@tanstack/react-query';
import {
  CATEGORIES_QUERY_KEY,
  CATEGORIES_STALE_TIME_MS,
  getCategories,
} from '../../api/categories';
import { withCategoryErrorTitle } from '../../components/shop/categoryLoadState';
import type { LoadError } from '../../components/shop/LoadErrorNotice';
import { toLoadError } from '../../components/shop/loadError';
import type { CategoryItem } from '../biz/productCreateTypes';

interface ShopCategories {
  /** GET /categories 응답의 items(평평한 목록). 불러오는 중이거나 실패했으면 빈 목록이다. */
  categories: readonly CategoryItem[];
  /** 처음 불러오는 중. */
  isLoading: boolean;
  /** 받은 목록이 없을 때의 조회 실패. 이미 받은 목록이 있으면 다시 조회가 실패해도 없다. */
  error: LoadError | undefined;
  /** 다시 불러오기. */
  retry: () => void;
}

interface UseShopCategoriesOptions {
  /** false이면 부르지 않는다. 소비자가 아닌 역할의 레이아웃처럼 분류를 쓰지 않는 곳에서 끈다. */
  enabled?: boolean;
}

const NO_CATEGORIES: readonly CategoryItem[] = [];

/**
 * 장보기 분류 목록(헤더 카테고리 메뉴·분류 칩·모바일 카테고리 화면·홈 배너·섹션이 함께 쓴다). GET /categories를 조회한다(ROC-36).
 * 상품 생성 도우미·운영자 심사 상세와 같은 캐시 키(CATEGORIES_QUERY_KEY)를 써서 한 번 받으면 함께 쓴다.
 * 소비자·기업·운영자 모두 부를 수 있지만 비회원과 가입용 토큰은 401이라, 로그인한 사람의 화면에서만 부른다.
 */
export function useShopCategories({
  enabled = true,
}: UseShopCategoriesOptions = {}): ShopCategories {
  const query = useQuery({
    queryKey: CATEGORIES_QUERY_KEY,
    queryFn: getCategories,
    staleTime: CATEGORIES_STALE_TIME_MS,
    enabled,
  });

  return {
    categories: query.data?.items ?? NO_CATEGORIES,
    // 끈 조회는 영원히 pending이라 불러오는 중으로 보지 않는다.
    isLoading: enabled && query.isPending,
    // 받은 목록이 있으면 창 포커스 같은 다시 조회가 실패해도 그대로 보여 준다.
    // 분류 조회 실패임을 제목으로 알린다(같은 화면의 상품 목록 오류와 구분).
    error: query.data ? undefined : withCategoryErrorTitle(toLoadError(query.error)),
    retry: () => void query.refetch(),
  };
}
