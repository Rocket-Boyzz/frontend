import { generatePath } from 'react-router';
import { ROUTES } from '../../routes/paths';

/** 상품 상세 주소. 예: /shop/products/{productId} */
export function productDetailPath(productId: string): string {
  return generatePath(ROUTES.shopProduct.path, { productId });
}

/**
 * 장보기 목록을 분류로 좁힌 주소. 쿼리 이름은 GET /products의 categoryId와 같다.
 * /shop이 이 쿼리를 읽는 일은 분류 선택(ROC-35)에서 한다. 그 전에는 전체 목록이 보인다.
 */
export function shopCategoryPath(categoryId: number): string {
  return `${ROUTES.shop.path}?categoryId=${categoryId}`;
}
