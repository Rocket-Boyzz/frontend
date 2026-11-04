import type { CategoryItem } from '../biz/productCreateTypes';
import { SHOP_CATEGORY_MOCKS } from './categoryMocks';

interface ShopCategories {
  /** GET /categories 응답의 items(평평한 목록). */
  categories: readonly CategoryItem[];
}

/**
 * 장보기 분류 목록(헤더 카테고리 메뉴·분류 칩·모바일 카테고리 화면이 함께 쓴다). 지금은 목 데이터다(ROC-35).
 * 연동(ROC-36)에서 GET /categories 조회(getCategories)로 바꾸고, 그때 로딩·오류 상태를 이 반환값에 더한다.
 */
export function useShopCategories(): ShopCategories {
  return { categories: SHOP_CATEGORY_MOCKS.items };
}
