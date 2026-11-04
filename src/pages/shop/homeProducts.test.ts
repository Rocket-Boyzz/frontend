import { describe, expect, it } from 'vitest';
import { HOME_PRODUCT_MOCKS } from './homeProductMocks';
import { fetchHomeSectionProducts, toHomeSections } from './homeProducts';
import { HOME_SECTION_DEFINITIONS, HOME_SECTION_SIZE } from './homeSections';

function typeOf(id: string) {
  return HOME_PRODUCT_MOCKS.find((item) => item.id === id)?.productType;
}

describe('홈 상품 섹션 (ROC-191)', () => {
  it('ROC-191: 섹션마다 정해진 분류의 상품만 최대 4개를 돌려준다', async () => {
    for (const { categoryId } of HOME_SECTION_DEFINITIONS) {
      const products = await fetchHomeSectionProducts(categoryId);

      expect(products).toHaveLength(HOME_SECTION_SIZE);
      expect(products.every((product) => product.categoryId === categoryId)).toBe(true);
    }
    expect(await fetchHomeSectionProducts(4, 2)).toHaveLength(2);
    expect(await fetchHomeSectionProducts(999)).toEqual([]);
  });

  it('ROC-191: 목 데이터는 섹션마다 출시 예정과 기존 상품이 섞여 있다(유형으로 거르지 않는다)', async () => {
    for (const { categoryId } of HOME_SECTION_DEFINITIONS) {
      const products = await fetchHomeSectionProducts(categoryId);

      expect(new Set(products.map((product) => typeOf(product.id)))).toEqual(
        new Set(['upcoming', 'existing']),
      );
    }
  });

  it('ROC-191: 섹션 정의에 조회한 상품을 순서대로 붙이고, 없는 섹션은 빈 목록으로 둔다', () => {
    const sections = toHomeSections([[HOME_PRODUCT_MOCKS[0]]]);

    expect(sections.map((section) => section.title)).toEqual(
      HOME_SECTION_DEFINITIONS.map((definition) => definition.title),
    );
    expect(sections[0].products).toEqual([HOME_PRODUCT_MOCKS[0]]);
    expect(sections[1].products).toEqual([]);
  });
});
