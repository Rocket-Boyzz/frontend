import type { ProductSummary } from '../../components/shop/productTypes';
import { HOME_PRODUCT_MOCKS } from './homeProductMocks';
import { HOME_SECTION_DEFINITIONS, HOME_SECTION_SIZE, type HomeSection } from './homeSections';

/**
 * 홈 섹션 하나의 상품을 받는 데이터 출처. 지금은 목 데이터를 분류로 거른다.
 * ROC-192에서 getProducts({ categoryId })(GET /products?categoryId=…)의 앞 size개로 이 함수만 바꾼다.
 * 출시 예정·기존 상품은 유형으로 거르지 않고 응답 순서대로 섞어 둔다.
 */
export function fetchHomeSectionProducts(
  categoryId: number,
  size: number = HOME_SECTION_SIZE,
): Promise<ProductSummary[]> {
  return Promise.resolve(
    HOME_PRODUCT_MOCKS.filter((product) => product.categoryId === categoryId).slice(0, size),
  );
}

/** 섹션 정의에 조회한 상품을 붙인다. 조회 순서는 정의 순서와 같다. */
export function toHomeSections(productsBySection: readonly ProductSummary[][]): HomeSection[] {
  return HOME_SECTION_DEFINITIONS.map((definition, index) => ({
    ...definition,
    products: productsBySection[index] ?? [],
  }));
}
