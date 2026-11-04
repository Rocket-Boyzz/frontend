import { describe, expect, it } from 'vitest';
import { productDetailPath, shopCategoryPath } from './productPaths';

describe('productPaths (ROC-191)', () => {
  it('ROC-191: 분류로 좁힌 장보기 주소는 GET /products와 같은 categoryId 쿼리를 쓴다', () => {
    expect(shopCategoryPath(4)).toBe('/shop?categoryId=4');
  });

  it('상품 상세 주소는 상품 id를 경로에 넣는다', () => {
    expect(productDetailPath('abc')).toBe('/shop/products/abc');
  });
});
