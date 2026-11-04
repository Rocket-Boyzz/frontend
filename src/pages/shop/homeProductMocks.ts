import type { ProductSummary } from '../../components/shop/productTypes';

/** GET /api/v1/products 응답 항목의 모양. 홈은 productType으로 거르지 않는다(FR-023). */
export interface HomeProductItem extends ProductSummary {
  productType: 'upcoming' | 'existing';
}

function item(
  id: string,
  productType: HomeProductItem['productType'],
  categoryId: number,
  name: string,
  unitLabel: string,
  price: number,
): HomeProductItem {
  return { id, productType, categoryId, name, price, unitLabel, imageUrl: '' };
}

/**
 * 홈 상품 목 데이터(API 연동은 ROC-192). 섹션 분류(간편조리식품 4, 라면/면류 1)마다 출시 예정과 기존 상품을 섞어 두었고,
 * 분류로 거르는지 확인할 수 있게 다른 분류 상품도 넣었다. 일부 이름·가격은 Figma SCR-005(96:5) 예시다.
 * 이미지는 Figma에서 이미지 자리라 비워 둔다.
 */
export const HOME_PRODUCT_MOCKS: readonly HomeProductItem[] = [
  item('0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a06', 'existing', 4, '떡갈비 냉동 김밥', '230g', 3900),
  item('0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a11', 'upcoming', 4, '참치마요 컵밥', '250g', 3300),
  item('0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a12', 'existing', 4, '치즈 불닭 볶음밥', '210g×2', 5900),
  item('0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a13', 'upcoming', 4, '새우 야채죽', '280g', 3500),
  item('0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a02', 'upcoming', 1, '불향 마라 비빔면', '130g×4', 4900),
  item('0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a03', 'existing', 1, '얼큰라면 멀티팩', '120g×5', 4480),
  item('0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a07', 'existing', 1, '짜장 비빔면', '140g×4', 5280),
  item('0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a09', 'upcoming', 1, '진한 사골곰탕면', '110g×4', 4980),
  item('0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a01', 'upcoming', 2, '버터풍미 오징어채', '200g', 4900),
  item('0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a05', 'existing', 2, '버터꿀 감자칩', '60g', 1700),
  item('0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a04', 'upcoming', 3, '콜라향 제로 탄산수', '500ml', 1500),
];
