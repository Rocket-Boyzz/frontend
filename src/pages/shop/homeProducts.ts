import type { ProductSummary } from '../../components/shop/productTypes';
import { HOME_PRODUCT_MOCKS } from './homeProductMocks';
import { HOME_SECTION_SIZE, type HomeSection, type HomeSectionTarget } from './homeSections';

/**
 * 섹션 하나에 보여 줄 목 상품(동기). 분류로 거른 앞의 size개이고, 상품의 categoryId는 섹션이 찾은 실제 분류 id다.
 * 목 상품은 id가 아니라 네이버 분류 코드로 분류를 들고 있어(homeProductMocks), 환경마다 id가 달라도 섹션에 계속 보인다.
 */
export function homeSectionMockProducts(
  { categoryId, naverCategoryCode }: Pick<HomeSectionTarget, 'categoryId' | 'naverCategoryCode'>,
  size: number = HOME_SECTION_SIZE,
): ProductSummary[] {
  return HOME_PRODUCT_MOCKS.filter((product) => product.naverCategoryCode === naverCategoryCode)
    .slice(0, size)
    .map(({ id, name, price, unitLabel, imageUrl }) => ({
      id,
      name,
      price,
      unitLabel,
      imageUrl,
      categoryId,
    }));
}

/**
 * 홈 섹션 하나의 상품을 받는 데이터 출처. 지금은 목 데이터를 분류로 거른다.
 * ROC-192에서 getProducts({ categoryId: target.categoryId })(GET /products?categoryId=…)의 앞 size개로 이 함수만 바꾼다.
 * 출시 예정·기존 상품은 유형으로 거르지 않고 응답 순서대로 섞어 둔다.
 */
export function fetchHomeSectionProducts(
  target: Pick<HomeSectionTarget, 'categoryId' | 'naverCategoryCode'>,
  size: number = HOME_SECTION_SIZE,
): Promise<ProductSummary[]> {
  return Promise.resolve(homeSectionMockProducts(target, size));
}

/** 분류가 정해진 섹션에 조회한 상품을 붙인다. 조회 순서는 섹션 순서와 같다. */
export function toHomeSections(
  targets: readonly HomeSectionTarget[],
  productsBySection: readonly ProductSummary[][],
): HomeSection[] {
  return targets.map((target, index) => ({
    ...target,
    products: productsBySection[index] ?? [],
  }));
}
