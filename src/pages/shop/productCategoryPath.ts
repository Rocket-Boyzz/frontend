import type { CategoryItem } from '../biz/productCreateTypes';

/** 상품 상세에 보일 분류. 경로는 대분류부터 상품의 분류까지, 중분류 이름은 경로 표시와 모바일 상단 제목에 쓴다. */
export interface ProductCategoryLabel {
  /** 예: ['식품', '라면/면류', '컵라면'] */
  path: readonly string[];
  /** 경로 안의 중분류(depth 2) 이름. 상품의 분류가 대분류면 없다. */
  middleName: string | undefined;
}

/** 분류 단계는 3단계라, 이보다 많이 거슬러 올라가면 잘못된 목록(순환)으로 보고 멈춘다. */
const MAX_CATEGORY_DEPTH = 3;

/**
 * 상품의 categoryId(GET /products/{id})로 GET /categories 평평한 목록에서 분류 경로를 찾는다(ROC-241).
 * 준비 중(isOpen=false)인 분류에 속한 상품도 이름은 보인다. 상품 자체가 내려가는 규칙은 서버가 정한다.
 * id가 없거나 위쪽 분류를 찾을 수 없어 경로가 끊기면 일부만 보이지 않도록 undefined다.
 */
export function findProductCategory(
  items: readonly CategoryItem[],
  categoryId: number,
): ProductCategoryLabel | undefined {
  const names: string[] = [];
  let middleName: string | undefined;
  let current = items.find((item) => item.id === categoryId);

  while (current) {
    names.unshift(current.name);
    if (current.depth === 2) middleName = current.name;
    if (current.parentCategoryId === null) return { path: names, middleName };
    if (names.length >= MAX_CATEGORY_DEPTH) return undefined;
    const parentId: number = current.parentCategoryId;
    current = items.find((item) => item.id === parentId);
  }
  return undefined;
}
