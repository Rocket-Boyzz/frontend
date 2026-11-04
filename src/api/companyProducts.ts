import { unexpectedResponseError } from './apiError';
import { patchJson } from './client';

/*
 * 자사 상품 관리 API(백엔드 API 명세서 §7, backend CompanyProductController 기준). 기업만 부른다.
 * 지금은 상품 내리기만 있다(FR-048). 내린 상품을 다시 진열하는 경로는 없다(hidden → listed 불가).
 *
 * 오류(앞에서 걸린 하나만 응답): 403 FORBIDDEN(기업 아님) → 404 PRODUCT_NOT_FOUND → 403 FORBIDDEN_COMPANY(다른 기업 상품)
 * → 400 INVALID_STATUS(hidden이 아닌 값) · 400 INVALID_INPUT(형식이 틀린 id·깨진 본문).
 * 화면 연결(내리기 버튼)은 ROC-47·48이다.
 */

export const COMPANY_PRODUCTS_PATH = '/company/products';

/** 내린 상품 상태 값. 요청 본문과 응답 모두 이 값이다. */
export const HIDDEN_PRODUCT_STATUS = 'hidden';

/** 상품 내리기 200 응답. */
export interface HiddenCompanyProduct {
  id: string;
  name: string;
  /** 원 단위 정수. */
  price: number;
  status: typeof HIDDEN_PRODUCT_STATUS;
  /** 처음 진열된 시각(반응 수집 시작일). 내려도 바뀌지 않는다. ISO 8601 UTC */
  listedAt: string;
  /** 이 상품을 만든 등록 건. 등록 건과 이어지지 않은 상품이면 null이다. */
  productDraftId: string | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function parseHiddenProduct(data: unknown, status: number): HiddenCompanyProduct {
  if (
    !isRecord(data) ||
    !isNonEmptyString(data.id) ||
    typeof data.name !== 'string' ||
    !Number.isInteger(data.price) ||
    data.status !== HIDDEN_PRODUCT_STATUS ||
    typeof data.listedAt !== 'string' ||
    (data.productDraftId !== null && !isNonEmptyString(data.productDraftId))
  ) {
    throw unexpectedResponseError(status);
  }
  return {
    id: data.id,
    name: data.name,
    // Number.isInteger는 타입을 좁히지 않아 위에서 확인한 값을 숫자로 적는다.
    price: data.price as number,
    status: HIDDEN_PRODUCT_STATUS,
    listedAt: data.listedAt,
    productDraftId: data.productDraftId as string | null,
  };
}

/**
 * 자사 상품을 내린다(200). 이미 내린 상품도 아무것도 바꾸지 않고 200으로 같은 응답을 주므로(멱등)
 * 중복 클릭·재시도에 안전하다. Idempotency-Key는 받지 않는다. 실패하면 ApiError를 던진다.
 * 내려도 등록 건은 approved로 남아 수정본 저장·진열 요청은 계속 409 PRODUCT_LISTED다.
 */
export function hideCompanyProduct(productId: string): Promise<HiddenCompanyProduct> {
  return patchJson(
    `${COMPANY_PRODUCTS_PATH}/${encodeURIComponent(productId)}`,
    { status: HIDDEN_PRODUCT_STATUS },
    parseHiddenProduct,
  );
}
