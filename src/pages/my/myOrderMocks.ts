import type { VirtualOrder } from '../../api/virtualOrders';

/*
 * 주문 내역(SCR-011) 예시 데이터. 상품명·수량·금액·카드 이름은 Figma 프레임(108:1264)의 예시 값이다. imageUrl·productStatus는 backend 응답(ROC-309) 모양이고, 예시는 대표 이미지 없음(null)·진열 중(listed)이다. productType·priceRating은 ROC-314 응답 모양이고, 콜라향 제로 탄산수·떡갈비 냉동 김밥만 테스트 상품(upcoming)이고 이미 가격 평가했다(fair·cheap)라 SCR-011 상태에는 가격 평가 줄이 붙지 않는다. 가격 평가 줄을 보는 예시는 화면 상태 미리보기가 priceRating을 null로 바꿔 만든다.
 * 품목 금액은 소계라 단가 × 수량이 Figma 금액과 같게 단가를 정했다(3,000원 = 1,500원 × 2개).
 * 주문번호는 Figma 예시("2610281422")가 아니라 API 형식(yyyyMMdd-NNNNNN)이다. 시각은 Asia/Seoul 값을 UTC로 옮겼다(14:22 → 05:22Z).
 * 마이페이지는 GET /virtual-orders로 연결했다(ROC-40). 이 목 데이터는 화면 상태 미리보기(dev)와 화면 단위 테스트만 쓴다.
 */
export const MOCK_VIRTUAL_ORDERS: readonly VirtualOrder[] = [
  {
    id: '6a1f0c2d-3b4e-4f5a-8b6c-7d8e9f0a1b02',
    orderNo: '20261028-000002',
    purchasePath: 'cart',
    totalAmount: 8600,
    payLabel: '새벽카드',
    items: [
      {
        productId: '0b7c6f4e-1d2a-4c3b-9e8f-7a6b5c4d3e01',
        productName: '콜라향 제로 탄산수',
        presentedPrice: 1500,
        quantity: 2,
        imageUrl: null,
        productStatus: 'listed',
        productType: 'upcoming',
        priceRating: 'fair',
      },
      {
        productId: '0b7c6f4e-1d2a-4c3b-9e8f-7a6b5c4d3e02',
        productName: '버터꿀 감자칩',
        presentedPrice: 1700,
        quantity: 1,
        imageUrl: null,
        productStatus: 'listed',
        productType: 'existing',
        priceRating: null,
      },
      {
        productId: '0b7c6f4e-1d2a-4c3b-9e8f-7a6b5c4d3e03',
        productName: '떡갈비 냉동 김밥',
        presentedPrice: 3900,
        quantity: 1,
        imageUrl: null,
        productStatus: 'listed',
        productType: 'upcoming',
        priceRating: 'cheap',
      },
    ],
    createdAt: '2026-10-28T05:22:00.000Z',
  },
  {
    id: '6a1f0c2d-3b4e-4f5a-8b6c-7d8e9f0a1b01',
    orderNo: '20261028-000001',
    purchasePath: 'cart',
    totalAmount: 8300,
    payLabel: '간편결제',
    items: [
      {
        productId: '0b7c6f4e-1d2a-4c3b-9e8f-7a6b5c4d3e04',
        productName: '버터풍미 오징어채',
        presentedPrice: 4900,
        quantity: 1,
        imageUrl: null,
        productStatus: 'listed',
        productType: 'existing',
        priceRating: null,
      },
      {
        productId: '0b7c6f4e-1d2a-4c3b-9e8f-7a6b5c4d3e02',
        productName: '버터꿀 감자칩',
        presentedPrice: 1700,
        quantity: 2,
        imageUrl: null,
        productStatus: 'listed',
        productType: 'existing',
        priceRating: null,
      },
    ],
    createdAt: '2026-10-28T04:01:00.000Z',
  },
];
