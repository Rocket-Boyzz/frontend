import { getProducts } from '../../api/products';
import type { ProductSummary } from '../../components/shop/productTypes';
import { HOME_SECTION_SIZE, type HomeSection, type HomeSectionTarget } from './homeSections';

/**
 * 홈 섹션 하나의 상품을 받는다(ROC-192). GET /products?categoryId=…&size=4의 첫 페이지만 쓴다.
 * 중분류 id를 넘기면 하위 분류 상품까지 서버가 찾고, 순서는 응답 순서(진열 시각·id 내림차순) 그대로다.
 * 출시 예정·기존 상품은 유형으로 거르지 않고 섞인 채로 둔다(FR-023). 실패는 그대로 던져 호출한 쪽(useHomeSections)이 다시 받는다.
 */
export async function fetchHomeSectionProducts(
  { categoryId }: Pick<HomeSectionTarget, 'categoryId'>,
  size: number = HOME_SECTION_SIZE,
): Promise<ProductSummary[]> {
  const page = await getProducts({ categoryId, size });
  // 화면이 그리는 개수와 노출 대상이 어긋나지 않게 서버가 더 보내도 size개로 자른다.
  return page.items.slice(0, size);
}

/**
 * 분류가 정해진 섹션에 조회한 상품을 붙인다. 조회 순서는 섹션 순서와 같다.
 * 상품이 undefined인 섹션은 아직 받지 못한 것이다(불러오는 중이거나 실패해 다시 받는 중). 상품은 빈 배열로 두고 isLoading을 켠다.
 * 빈 배열로 받은 섹션(상품 0개)은 받은 것이므로 isLoading을 켜지 않는다.
 */
export function toHomeSections(
  targets: readonly HomeSectionTarget[],
  productsBySection: readonly (readonly ProductSummary[] | undefined)[],
): HomeSection[] {
  return targets.map((target, index) => {
    const products = productsBySection[index];
    return { ...target, products: products ?? [], isLoading: products === undefined };
  });
}
