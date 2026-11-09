/*
 * 화면 상태 미리보기용 예시 데이터. 값은 Figma SCR-005~007 프레임(96:5·97:116·98:268)에 적힌 예시 상품이다.
 * Figma에서 실제 이미지가 있는 상품은 오징어채뿐이고(Image/Product Default 47:22), 나머지는 이미지 자리라
 * imageUrl을 비워 둔다(ProductImage가 이미지 자리 바탕만 그린다).
 */
import type { CartItem } from '../../components/cart/cartTypes';
import type {
  CheckoutItem,
  CompletedOrder,
  PriceRatingItem,
} from '../../components/checkout/checkoutTypes';
import { middleCategoryChips } from '../../components/shop/categoryTree';
import type {
  ProductCategory,
  ProductDetail,
  ProductSummary,
} from '../../components/shop/productTypes';
import {
  MIDDLE_CATEGORY_IDS,
  SHOP_CATEGORY_MOCKS,
  SHOP_CATEGORY_MOCKS_WITH_CLOSED,
} from '../shop/categoryMocks';
import { toHomeBanners } from '../shop/homeBanners';
import { homeSectionMockProducts } from '../shop/homeProductMocks';
import {
  HOME_SECTION_DEFINITIONS,
  resolveHomeSectionTargets,
  type HomeSection,
} from '../shop/homeSections';
// Figma Image/Product Default(47:22) 원본(1186×1326 PNG, 2.1MB)을 가로 1040px JPEG로 줄인 파일. 개발 미리보기에만 쓴다.
import productDefaultImage from './assets/product-default.jpg';

/** 분류 칩: 분류 목 데이터(categoryMocks, 백엔드 시드 모양)의 중분류 5개. Figma 장보기 프레임(97:116·97:251)의 칩 이름은 예시라 시드 이름을 쓴다. */
export const DEV_CATEGORIES: readonly ProductCategory[] = middleCategoryChips(
  SHOP_CATEGORY_MOCKS.items,
);

/** 홈 배너(실제 분류 코드를 분류 목 데이터에서 찾은 것). */
export const DEV_HOME_BANNERS = toHomeBanners(SHOP_CATEGORY_MOCKS.items);

function product(
  id: string,
  name: string,
  unitLabel: string,
  price: number,
  categoryId: number,
  imageUrl = '',
): ProductSummary {
  return { id, name, unitLabel, price, categoryId, imageUrl };
}

const SQUID = product(
  '0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a01',
  '버터풍미 오징어채',
  '200g',
  4900,
  MIDDLE_CATEGORY_IDS.snack,
  productDefaultImage,
);
const MALA = product(
  '0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a02',
  '불향 마라 비빔면',
  '130g×4',
  4900,
  MIDDLE_CATEGORY_IDS.noodle,
);
const SPICY_RAMEN = product(
  '0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a03',
  '얼큰라면 멀티팩',
  '120g×5',
  4480,
  MIDDLE_CATEGORY_IDS.noodle,
);
const COLA = product(
  '0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a04',
  '콜라향 제로 탄산수',
  '500ml',
  1500,
  MIDDLE_CATEGORY_IDS.iceCream,
);
const CHIPS = product(
  '0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a05',
  '버터꿀 감자칩',
  '60g',
  1700,
  MIDDLE_CATEGORY_IDS.snack,
);
const GIMBAP = product(
  '0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a06',
  '떡갈비 냉동 김밥',
  '230g',
  3900,
  MIDDLE_CATEGORY_IDS.frozenMeal,
);
const JJAJANG = product(
  '0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a07',
  '짜장 비빔면',
  '140g×4',
  5280,
  MIDDLE_CATEGORY_IDS.noodle,
);
const TRUFFLE = product(
  '0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a08',
  '트러플 향 간장',
  '250ml',
  9800,
  MIDDLE_CATEGORY_IDS.mealKit,
);

/** SCR-006 장보기 기본(97:116) 순서. */
export const DEV_SHOP_PRODUCTS: readonly ProductSummary[] = [
  SQUID,
  MALA,
  SPICY_RAMEN,
  COLA,
  CHIPS,
  GIMBAP,
  JJAJANG,
  TRUFFLE,
];

const DEV_HOME_SECTION_CODES: readonly string[] = ['50000026', '50013960'];

/** SCR-005 홈 분류별 섹션(목 데이터와 같은 값). 불러오는 중·오류는 화면 상태 미리보기가 따로 그린다. */
export const DEV_HOME_SECTIONS: readonly HomeSection[] = resolveHomeSectionTargets(
  SHOP_CATEGORY_MOCKS.items,
  // 실제 홈은 후보 5개 중 2개를 무작위로 고른다. 미리보기는 모양이 항상 같도록 상품이 4개씩 있는 두 분류로 고정한다.
  HOME_SECTION_DEFINITIONS.filter(({ naverCategoryCode }) =>
    DEV_HOME_SECTION_CODES.includes(naverCategoryCode),
  ),
).map((target) => ({ ...target, products: homeSectionMockProducts(target) }));

/** SCR-007 상품 상세(98:268). */
export const DEV_PRODUCT_DETAIL: ProductDetail = {
  ...SQUID,
  unitLabel: '200g · 1봉',
  description:
    '버터 향을 입힌 부드러운 오징어채 간식입니다. 짭짤한 맛과 고소한 버터 풍미를 함께 담았어요.\n한 봉(200g)으로 여럿이 나눠 먹기 좋고, 맥주 안주나 출출할 때 간식으로 잘 어울려요.',
};
export const DEV_PRODUCT_CATEGORY_NAME = '과자/떡/베이커리';
export const DEV_PRODUCT_CATEGORY_PATH = ['가공식품', '과자/떡/베이커리', '스낵'] as const;

function checkoutItem(product: ProductSummary, quantity: number): CheckoutItem {
  return { productId: product.id, productName: product.name, price: product.price, quantity };
}

/** SCR-009 가상 주문·결제(100:500·103:1175) 주문 상품: 3종 4개, 8,600원. */
export const DEV_CHECKOUT_ITEMS: readonly CheckoutItem[] = [
  checkoutItem(COLA, 2),
  checkoutItem(CHIPS, 1),
  checkoutItem(GIMBAP, 1),
];

/**
 * SCR-008 장바구니(100:320·103:1109) 담은 상품: 3종 4개, 8,600원. SCR-009와 같은 주문이다.
 * Figma 썸네일은 이미지 자리(예시 글자 '콜라향' 등은 임시 표기)라 imageUrl을 비운다.
 */
export const DEV_CART_ITEMS: readonly CartItem[] = [
  { ...checkoutItem(COLA, 2), imageUrl: COLA.imageUrl },
  { ...checkoutItem(CHIPS, 1), imageUrl: CHIPS.imageUrl },
  { ...checkoutItem(GIMBAP, 1), imageUrl: GIMBAP.imageUrl },
];

/** SCR-009를 상품 상세에서 바로 구매로 열었을 때(상품 1개). Figma에는 1개 프레임이 없다. */
export const DEV_BUY_NOW_ITEMS: readonly CheckoutItem[] = [checkoutItem(SQUID, 1)];

/** SCR-010 가상 주문 완료(100:1165·103:1225) 주문 결과. */
export const DEV_COMPLETED_ORDER: CompletedOrder = {
  orderNo: '2610281422',
  payLabel: '새벽카드',
  totalAmount: 8600,
};

/** SCR-010 가격 평가를 묻는 상품(100:1237·100:1248). 감자칩은 묻지 않는 예시다. */
export const DEV_PRICE_RATING_ITEMS: readonly PriceRatingItem[] = [COLA, GIMBAP].map((product) => ({
  productId: product.id,
  productName: product.name,
  price: product.price,
}));

/** 소비자 헤더 예시(Header/Consumer 93:52). */
export const DEV_CONSUMER_HEADER = {
  nickname: '장보는곰',
  cartCount: 3,
  // 헤더 카테고리 메뉴(마우스를 올리면 펼쳐짐)가 미리보기에서도 동작하도록 분류 목 데이터를 넘긴다.
  // Figma 메뉴(187:1756)처럼 준비 중 대분류가 보이게 준비 중 사례가 든 목 데이터를 쓴다.
  categories: SHOP_CATEGORY_MOCKS_WITH_CLOSED.items,
} as const;

function subcategories(firstId: number, names: readonly string[]): ProductCategory[] {
  return names.map((name, index) => ({ id: firstId + index, name }));
}

/**
 * SCR-006 소분류 패널 예시(ROC-232 Figma 544:3191·545:3295·545:3519·545:3605): 스낵/과자의 소분류 12개.
 * 이름·순서는 Figma 프레임 그대로이고 id는 미리보기용이다(분류 목 데이터의 소분류와 따로 둔다).
 * 쿠키/비스킷을 고른 상태로 그린다. 고른 소분류를 패널 맨 앞으로 옮기는 일은 패널이 한다.
 */
export const DEV_SNACK_SUBCATEGORIES: readonly ProductCategory[] = subcategories(1001, [
  '일반스낵',
  '쿠키/비스킷',
  '파이/케익',
  '과자/쿠키세트',
  '팝콘/강냉이류',
  '기타과자',
  '가공안주류',
  '그래놀라',
  '시리얼바',
  '단백질바',
  '후레이크',
  '기타시리얼',
]);
export const DEV_SNACK_SUBCATEGORY_SELECTED_ID = 1002;

/** 소분류가 많은 중분류 예시(Figma 545:3400·545:3469): 냉동/간편조리식품의 소분류 19개. 이름·순서는 Figma 프레임 그대로다. */
export const DEV_FROZEN_SUBCATEGORIES: readonly ProductCategory[] = subcategories(2001, [
  '피자',
  '핫도그',
  '햄버거',
  '만두/딤섬',
  '샐러드',
  '어묵',
  '튀김류',
  '도시락',
  '떡볶이',
  '카레/짜장',
  '함박/미트볼',
  '맛살/게살',
  '누룽지',
  '스프',
  '죽',
  '라이스페이퍼',
  '묵',
  '동그랑땡/완자',
  '기타냉동/간편조리식품',
]);
