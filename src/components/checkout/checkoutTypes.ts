import type { LoadError } from '../shop/LoadErrorNotice';

/*
 * 가상 주문·결제(SCR-009)와 가상 주문 완료(SCR-010)가 받는 값.
 * 주문 요청·응답(POST /virtual-orders)과의 연결은 ROC-34가 한다. 금액은 원 단위 정수, 수량은 1~99.
 */

/** 주문할 상품 한 줄. 바로 구매는 1개, 장바구니 결제는 여러 개. */
export interface CheckoutItem {
  productId: string;
  productName: string;
  /** 화면에 보인 가격(원). 금액 = price × quantity. 할인·반올림 없이 계산한다(D11). */
  price: number;
  quantity: number;
}

/** 결제 수단 3종(D23). 모두 가상이며 실제 결제는 없다(BR-001). */
export type PaymentMethod = 'card' | 'easyPay' | 'bankTransfer';

/** '결제하기'가 밖으로 넘기는 값. payLabel은 주문 요청의 payLabel(고른 결제 수단 이름)로 쓴다. */
export interface CheckoutSubmission {
  paymentMethod: PaymentMethod;
  /** 가상 카드면 카드 이름(예: '새벽카드'), 그 밖에는 수단 이름(예: '간편결제'). 완료·주문 내역에 표시한다(D23). */
  payLabel: string;
}

/**
 * 결제 실패. 조회 실패와 같은 모양으로, 공통 오류 형식(api-convention)의 error.message·error.requestId를 옮긴다.
 * message가 없거나 빈 문자열이면 화면이 기본 문구를 쓴다.
 */
export type CheckoutError = LoadError;

/** 완료 화면에 보여 줄 주문. POST /virtual-orders 응답의 같은 이름 필드로 채운다. */
export interface CompletedOrder {
  orderNo: string;
  /** 응답의 payLabel. 없으면 결제 수단 줄을 두지 않는다. */
  payLabel?: string | null;
  /** 결제 금액(가상, 원). */
  totalAmount: number;
}

/** 가격 평가 답(FR-028): 비싸다 / 적절하다 / 싸다. 저장·전송 위치는 아직 정해지지 않았다. */
export type PriceRating = 'expensive' | 'fair' | 'cheap';

/** 가격 평가를 물어볼 상품(테스트 상품만, Figma Price Rating 94:142). 어느 상품을 물을지는 부르는 쪽이 정한다. */
export interface PriceRatingItem {
  productId: string;
  productName: string;
  /** 주문할 때 본 가격(원). */
  price: number;
}
