import { generatePath } from 'react-router';
import { ROUTES } from '../../routes/paths';

/** 상품 상세 주소. 예: /shop/products/{productId} */
export function productDetailPath(productId: string): string {
  return generatePath(ROUTES.shopProduct.path, { productId });
}

/** 장보기 검색 조건. 화면 상태이자 주소 쿼리(`/shop?categoryId=…&keyword=…`)의 내용이다. */
export interface ShopSearch {
  /** null이면 전체 분류. */
  categoryId: number | null;
  /** 앞뒤 공백을 지운 검색어. 비어 있으면 검색어 없음. */
  keyword: string;
}

/** GET /products의 쿼리 이름과 같다. 조회 연동(ROC-36)이 이 이름 그대로 API에 넘긴다. */
const CATEGORY_PARAM = 'categoryId';
const KEYWORD_PARAM = 'keyword';

/** 주소 쿼리에서 검색 조건을 읽는다. 정수가 아닌 분류 id나 공백뿐인 검색어는 없는 것으로 본다. */
export function parseShopSearch(params: URLSearchParams): ShopSearch {
  const rawCategoryId = params.get(CATEGORY_PARAM)?.trim() ?? '';
  const categoryId = /^\d+$/.test(rawCategoryId) ? Number(rawCategoryId) : null;
  return {
    categoryId: categoryId !== null && categoryId > 0 ? categoryId : null,
    keyword: params.get(KEYWORD_PARAM)?.trim() ?? '',
  };
}

/** 검색 조건을 담은 장보기 주소. 조건이 없으면 쿼리 없는 `/shop`이다. */
export function shopSearchPath({ categoryId, keyword }: Partial<ShopSearch>): string {
  const params = new URLSearchParams();
  if (categoryId) params.set(CATEGORY_PARAM, String(categoryId));
  const trimmedKeyword = keyword?.trim();
  if (trimmedKeyword) params.set(KEYWORD_PARAM, trimmedKeyword);
  const query = params.toString();
  return query ? `${ROUTES.shop.path}?${query}` : ROUTES.shop.path;
}

/**
 * 장보기 목록을 분류로 좁힌 주소. 쿼리 이름은 GET /products의 categoryId와 같다.
 * /shop이 이 쿼리를 읽어 분류 칩에 표시한다(ROC-35). 읽은 조건으로 실제 조회하는 일은 ROC-36에서 한다.
 */
export function shopCategoryPath(categoryId: number): string {
  return shopSearchPath({ categoryId });
}
