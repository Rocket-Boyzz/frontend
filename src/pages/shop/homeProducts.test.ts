import { afterEach, describe, expect, it } from 'vitest';
import { errorBody, mockApi } from '../../test/mockApi';
import { SHOP_CATEGORY_MOCKS } from './categoryMocks';
import { homeProductsResponse } from './homeProductMocks';
import { fetchHomeSectionProducts, toHomeSections } from './homeProducts';
import { HOME_SECTION_COUNT, HOME_SECTION_SIZE, resolveHomeSectionTargets } from './homeSections';

// 섹션 후보 중 앞의 둘(냉동/간편조리식품, 스낵/과자). 무작위 선택은 useHomeSections가 맡는다.
const TARGETS = resolveHomeSectionTargets(SHOP_CATEGORY_MOCKS.items).slice(0, HOME_SECTION_COUNT);

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
});

describe('홈 상품 섹션 조회 (ROC-192)', () => {
  it('ROC-192: 섹션 분류로 GET /products?categoryId=…&size=4 를 부르고 응답 순서대로 상품을 돌려준다', async () => {
    const [target] = TARGETS;
    server = mockApi(() => ({
      status: 200,
      data: homeProductsResponse(target, HOME_SECTION_SIZE),
    }));

    const products = await fetchHomeSectionProducts(target);

    expect(server.calls).toHaveLength(1);
    expect(server.calls[0]).toMatchObject({
      method: 'GET',
      url: `/products?categoryId=${target.categoryId}&size=${HOME_SECTION_SIZE}`,
    });
    expect(products).toHaveLength(HOME_SECTION_SIZE);
    expect(products.every((product) => product.categoryId === target.categoryId)).toBe(true);
    expect(products.map((product) => product.id)).toEqual(
      homeProductsResponse(target, HOME_SECTION_SIZE).items.map((item) => item.id),
    );
  });

  it('ROC-192: 첫 페이지만 쓴다. 다음 페이지(nextCursor)를 더 부르지 않는다', async () => {
    const [target] = TARGETS;
    server = mockApi(() => ({
      status: 200,
      data: { ...homeProductsResponse(target, 2), nextCursor: 'c-2' },
    }));

    const products = await fetchHomeSectionProducts(target, 2);

    expect(server.calls).toHaveLength(1);
    expect(server.calls[0].url).toBe(`/products?categoryId=${target.categoryId}&size=2`);
    expect(products).toHaveLength(2);
  });

  it('ROC-192: 서버가 size보다 많이 보내도 size개만 돌려준다(그리는 개수와 노출 대상이 같다)', async () => {
    const [target] = TARGETS;
    server = mockApi(() => ({
      status: 200,
      data: homeProductsResponse(target, HOME_SECTION_SIZE),
    }));

    const products = await fetchHomeSectionProducts(target, 2);

    expect(products).toHaveLength(2);
  });

  it('ROC-192: 서버 오류는 그대로 거절해 화면이 섹션을 다시 받게 한다', async () => {
    server = mockApi(() => ({ status: 500, data: errorBody('INTERNAL_ERROR', '서버 내부 오류') }));

    await expect(fetchHomeSectionProducts(TARGETS[0])).rejects.toMatchObject({
      status: 500,
      code: 'INTERNAL_ERROR',
    });
  });

  it('ROC-192: 분류가 정해진 섹션에 조회한 상품을 순서대로 붙이고, 받지 못한 섹션은 불러오는 중으로 둔다', () => {
    const product = {
      id: 'p-1',
      name: '상품',
      price: 1000,
      unitLabel: '100g',
      imageUrl: '',
      categoryId: TARGETS[0].categoryId,
    };

    const sections = toHomeSections(TARGETS, [[product], undefined]);

    expect(sections.map((section) => section.title)).toEqual(TARGETS.map((target) => target.title));
    expect(sections[0]).toMatchObject({ products: [product], isLoading: false });
    expect(sections[1]).toMatchObject({ products: [], isLoading: true });
  });

  it('ROC-192: 상품이 0개로 받은 섹션은 불러온 것이다(불러오는 중이 아니다)', () => {
    const sections = toHomeSections(TARGETS, [[], []]);

    expect(sections.every((section) => !section.isLoading && section.products.length === 0)).toBe(
      true,
    );
  });
});
