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
import type {
  ProductCategory,
  ProductDetail,
  ProductSummary,
} from '../../components/shop/productTypes';
import type { HomeBanner } from '../shop/ConsumerHomePage';
// Figma Image/Product Default(47:22) 원본(1186×1326 PNG, 2.1MB)을 가로 1040px JPEG로 줄인 파일. 개발 미리보기에만 쓴다.
import productDefaultImage from './assets/product-default.jpg';

export const DEV_CATEGORIES: readonly ProductCategory[] = [
  { id: 1, name: '라면/면류' },
  { id: 2, name: '과자/떡/베이커리' },
  { id: 3, name: '음료' },
  { id: 4, name: '간편조리식품' },
  { id: 5, name: '소스/드레싱' },
];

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
  2,
  productDefaultImage,
);
const MALA = product('0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a02', '불향 마라 비빔면', '130g×4', 4900, 1);
const SPICY_RAMEN = product(
  '0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a03',
  '얼큰라면 멀티팩',
  '120g×5',
  4480,
  1,
);
const COLA = product(
  '0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a04',
  '콜라향 제로 탄산수',
  '500ml',
  1500,
  3,
);
const CHIPS = product('0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a05', '버터꿀 감자칩', '60g', 1700, 2);
const GIMBAP = product('0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a06', '떡갈비 냉동 김밥', '230g', 3900, 4);
const JJAJANG = product('0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a07', '짜장 비빔면', '140g×4', 5280, 1);
const TRUFFLE = product('0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a08', '트러플 향 간장', '250ml', 9800, 5);
const SAGOL = product('0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a09', '진한 사골곰탕면', '110g×4', 4980, 1);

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

/** SCR-005 홈 신상품 섹션(96:69). */
export const DEV_HOME_NEW_PRODUCTS: readonly ProductSummary[] = [SQUID, MALA, COLA, GIMBAP];
/** SCR-005 홈 많이 찾는 상품 섹션(96:115). */
export const DEV_HOME_POPULAR_PRODUCTS: readonly ProductSummary[] = [
  SPICY_RAMEN,
  CHIPS,
  JJAJANG,
  SAGOL,
];

/** SCR-005 배너(96:52). Figma 표기 '01 / 05'에 맞춰 다섯 장을 둔다(2~5장은 같은 내용의 예시). */
export const DEV_HOME_BANNERS: readonly HomeBanner[] = Array.from({ length: 5 }, (_, index) => ({
  id: `banner-${index + 1}`,
  kicker: '오늘의 장보기 · 간편조리식품',
  title: '간편한 한 끼,\n더 맛있는 일상',
  description: '바쁜 하루에도 든든하게. 간편조리식품 신상을 먼저 만나 보세요.',
  actionLabel: '간편조리식품 둘러보기',
  mobileActionLabel: '둘러보기',
  to: '/shop',
}));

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
export const DEV_CONSUMER_HEADER = { nickname: '장보는곰', cartCount: 3 } as const;
