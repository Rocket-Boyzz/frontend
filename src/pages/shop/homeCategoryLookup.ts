import { findOpenCategoryByNaverCode } from '../../components/shop/categoryTree';
import type { CategoryItem } from '../biz/productCreateTypes';

/** 홈 배너·섹션이 가리키는 분류의 단계. 중분류(depth 2)여야 한다(칩·장보기 분류와 같은 단계). */
const HOME_CATEGORY_DEPTH = 2;

/**
 * 홈 배너·섹션의 분류 찾기. 네이버 분류 코드로 운영 중인 중분류를 찾는다. 없거나 준비 중이거나 중분류가 아니면 undefined다.
 * 배너·섹션이 같은 규칙을 쓰도록 한 곳에 둔다(homeBanners.ts·homeSections.ts·useHomeCategoryWarning.ts).
 */
export function findHomeCategory(
  categories: readonly CategoryItem[],
  naverCategoryCode: string,
): CategoryItem | undefined {
  return findOpenCategoryByNaverCode(categories, naverCategoryCode, { depth: HOME_CATEGORY_DEPTH });
}
