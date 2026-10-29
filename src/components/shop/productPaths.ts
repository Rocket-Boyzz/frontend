import { generatePath } from 'react-router';
import { ROUTES } from '../../routes/paths';

/** 상품 상세 주소. 예: /shop/products/{productId} */
export function productDetailPath(productId: string): string {
  return generatePath(ROUTES.shopProduct.path, { productId });
}
