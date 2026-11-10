import type { ProductSummary } from '../../components/shop/productTypes';
import { HOME_SECTION_SIZE, type HomeSectionTarget } from './homeSections';

/**
 * 테스트·개발용 픽스처다. 화면 경로(ConsumerHomeContainer·useHomeSections)는 쓰지 않고 GET /products를 부른다(ROC-192).
 * 개발 미리보기(pages/dev)와 테스트가 GET /products 응답 모양의 홈 상품을 만들 때 쓴다.
 * 분류 id는 환경마다 다를 수 있어 목 상품은 id가 아니라 네이버 분류 코드를 들고 있고, 섹션이 실제 분류 id로 찾아 둔 뒤
 * 같은 코드의 상품을 돌려준다. 홈은 productType으로 거르지 않는다(FR-023).
 */
export interface HomeProductItem extends Omit<ProductSummary, 'categoryId'> {
  productType: 'upcoming' | 'existing';
  naverCategoryCode: string;
}

/** 목 상품이 속한 중분류 코드(백엔드 시드). */
const FROZEN_MEAL = '50000026';
const SNACK = '50022619';
const NOODLE = '50013960';
const ICE_CREAM = '50023159';

function item(
  id: string,
  productType: HomeProductItem['productType'],
  naverCategoryCode: string,
  name: string,
  unitLabel: string,
  price: number,
): HomeProductItem {
  return { id, productType, naverCategoryCode, name, price, unitLabel, imageUrl: '' };
}

/**
 * 홈 상품 목 데이터. 섹션 분류(냉동/간편조리식품, 라면/면류)마다 출시 예정과 기존 상품을 섞어 두었고,
 * 분류로 거르는지 확인할 수 있게 다른 분류 상품도 넣었다. 일부 이름·가격은 Figma SCR-005(96:5) 예시다.
 * 이미지는 Figma에서 이미지 자리라 비워 둔다.
 */
export const HOME_PRODUCT_MOCKS: readonly HomeProductItem[] = [
  item(
    '0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a06',
    'existing',
    FROZEN_MEAL,
    '떡갈비 냉동 김밥',
    '230g',
    3900,
  ),
  item(
    '0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a11',
    'upcoming',
    FROZEN_MEAL,
    '참치마요 컵밥',
    '250g',
    3300,
  ),
  item(
    '0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a12',
    'existing',
    FROZEN_MEAL,
    '치즈 불닭 볶음밥',
    '210g×2',
    5900,
  ),
  item(
    '0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a13',
    'upcoming',
    FROZEN_MEAL,
    '새우 야채죽',
    '280g',
    3500,
  ),
  item(
    '0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a02',
    'upcoming',
    NOODLE,
    '불향 마라 비빔면',
    '130g×4',
    4900,
  ),
  item(
    '0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a03',
    'existing',
    NOODLE,
    '얼큰라면 멀티팩',
    '120g×5',
    4480,
  ),
  item('0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a07', 'existing', NOODLE, '짜장 비빔면', '140g×4', 5280),
  item(
    '0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a09',
    'upcoming',
    NOODLE,
    '진한 사골곰탕면',
    '110g×4',
    4980,
  ),
  item(
    '0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a01',
    'upcoming',
    SNACK,
    '버터풍미 오징어채',
    '200g',
    4900,
  ),
  item('0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a05', 'existing', SNACK, '버터꿀 감자칩', '60g', 1700),
  // 섹션에 쓰이지 않는 다른 분류 상품(분류로 거르는지 확인용).
  item(
    '0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a04',
    'upcoming',
    ICE_CREAM,
    '콜라향 제로 탄산수',
    '500ml',
    1500,
  ),
];

/**
 * 섹션 하나에 보여 줄 목 상품. 분류로 거른 앞의 size개이고, 상품의 categoryId는 섹션이 찾은 실제 분류 id다.
 * 목 상품은 id가 아니라 네이버 분류 코드로 분류를 들고 있어, 환경마다 id가 달라도 섹션에 계속 보인다.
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

/** GET /products?categoryId=…&size=… 응답 본문 모양의 목 데이터. productType을 포함하고 nextCursor는 없다. */
export function homeProductsResponse(
  target: Pick<HomeSectionTarget, 'categoryId' | 'naverCategoryCode'>,
  size: number = HOME_SECTION_SIZE,
) {
  const items = homeSectionMockProducts(target, size).map((product) => ({
    ...product,
    productType: HOME_PRODUCT_MOCKS.find((mock) => mock.id === product.id)?.productType,
  }));
  return { items, nextCursor: null };
}
