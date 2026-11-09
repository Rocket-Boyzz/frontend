/*
 * 장보기 화면이 받는 상품·분류 데이터. 필드 이름은 백엔드 API 명세 초안(GET /products, GET /products/{id},
 * GET /categories)의 응답 필드를 따른다. 응답을 이 모양으로 바꾸는 일은 연동 Task(ROC-32)가 한다.
 *
 * 상품 유형(출시 예정·기존)은 응답에서 읽어 두기만 하고 화면은 구분하지 않는다(Figma Guide D21). 배지·정렬·거르기에 쓰지 않는다.
 * 브랜드명·회사명은 응답에 없고 표시하지도 않는다(D2·BR-003).
 */

/** 상품 유형. upcoming = 테스트(출시 예정) 상품, existing = 기존 상품. */
export type ProductType = 'upcoming' | 'existing';

/** 목록·카드에 쓰는 상품 요약. */
export interface ProductSummary {
  /** uuid */
  id: string;
  name: string;
  /** 원 단위 정수. 받은 값을 그대로 표시한다(표시 가격 = 이벤트 presentedPrice, 결정 D11). */
  price: number;
  /** 용량·구성. 예: "200g · 1봉" */
  unitLabel: string;
  imageUrl: string;
  /** 분류 id(정수). 이름은 GET /categories에서 따로 받는다. */
  categoryId: number;
  /** 응답의 productType. 읽어 두기만 하고 화면에 쓰지 않는다. 없거나 모르는 값이면 비운다. */
  productType?: ProductType;
}

/** 상품 상세. */
export interface ProductDetail extends ProductSummary {
  /** 기업이 확정한 소개문. 줄바꿈(\n)을 그대로 보여 준다. */
  description: string;
}

/** 장보기 분류 칩에 쓰는 분류(네이버 중분류, 결정 D3). */
export interface ProductCategory {
  id: number;
  name: string;
}

/** 담기·바로 구매 콜백이 받는 값. */
export interface ProductQuantitySelection {
  productId: string;
  quantity: number;
}
