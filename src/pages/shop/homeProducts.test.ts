import { describe, expect, it } from 'vitest';
import { SHOP_CATEGORY_MOCKS } from './categoryMocks';
import { HOME_PRODUCT_MOCKS } from './homeProductMocks';
import { fetchHomeSectionProducts, toHomeSections } from './homeProducts';
import { HOME_SECTION_SIZE, resolveHomeSectionTargets } from './homeSections';

const TARGETS = resolveHomeSectionTargets(SHOP_CATEGORY_MOCKS.items);

function typeOf(id: string) {
  return HOME_PRODUCT_MOCKS.find((item) => item.id === id)?.productType;
}

describe('홈 상품 섹션 (ROC-191)', () => {
  it('ROC-191: 섹션마다 정해진 분류의 상품만 최대 4개를 돌려준다', async () => {
    for (const target of TARGETS) {
      const products = await fetchHomeSectionProducts(target);

      expect(products).toHaveLength(HOME_SECTION_SIZE);
      expect(products.every((product) => product.categoryId === target.categoryId)).toBe(true);
    }
    expect(await fetchHomeSectionProducts(TARGETS[0], 2)).toHaveLength(2);
    expect(
      await fetchHomeSectionProducts({ categoryId: 999, naverCategoryCode: 'no-such-code' }),
    ).toEqual([]);
  });

  it('ROC-36: 목 상품은 분류 id가 아니라 네이버 분류 코드로 걸러져, 분류 id가 달라도 같은 상품이 나온다', async () => {
    const [target] = TARGETS;

    const first = await fetchHomeSectionProducts(target);
    const other = await fetchHomeSectionProducts({
      ...target,
      categoryId: target.categoryId + 500,
    });

    expect(other.map((product) => product.id)).toEqual(first.map((product) => product.id));
    expect(other.every((product) => product.categoryId === target.categoryId + 500)).toBe(true);
  });

  it('ROC-191: 목 데이터는 섹션마다 출시 예정과 기존 상품이 섞여 있다(유형으로 거르지 않는다)', async () => {
    for (const target of TARGETS) {
      const products = await fetchHomeSectionProducts(target);

      expect(new Set(products.map((product) => typeOf(product.id)))).toEqual(
        new Set(['upcoming', 'existing']),
      );
    }
  });

  it('ROC-191: 분류가 정해진 섹션에 조회한 상품을 순서대로 붙이고, 없는 섹션은 빈 목록으로 둔다', () => {
    const product = {
      id: 'p-1',
      name: '상품',
      price: 1000,
      unitLabel: '100g',
      imageUrl: '',
      categoryId: TARGETS[0].categoryId,
    };

    const sections = toHomeSections(TARGETS, [[product]]);

    expect(sections.map((section) => section.title)).toEqual(TARGETS.map((target) => target.title));
    expect(sections[0].products).toEqual([product]);
    expect(sections[1].products).toEqual([]);
  });
});
