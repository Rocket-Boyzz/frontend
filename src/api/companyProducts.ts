import type { CompanyProductListItem } from '../pages/biz/companyProductTypes';
import { unexpectedResponseError } from './apiError';
import { getJson, patchJson } from './client';
import { isNonEmptyString, isRecord } from './metricsGuards';

/*
 * 자사 상품 관리 API(백엔드 API 명세서 §7, backend CompanyProductController 기준). 기업만 부른다.
 * 상품 내리기(FR-048)와 자사 상품 목록(ROC-54, backend ROC-194·공통 ADR-047)이 있다. 내린 상품을 다시 진열하는 경로는 없다(hidden → listed 불가).
 *
 * 내리기 오류(앞에서 걸린 하나만 응답): 403 FORBIDDEN(기업 아님) → 404 PRODUCT_NOT_FOUND → 403 FORBIDDEN_COMPANY(다른 기업 상품)
 * → 400 INVALID_STATUS(hidden이 아닌 값) · 400 INVALID_INPUT(형식이 틀린 id·깨진 본문).
 * 화면 연결(내리기 버튼)은 ROC-47·48이다.
 *
 * 목록 오류(앞에서 걸린 하나만 응답): 401 UNAUTHORIZED(토큰 없음·기업 계정 없음) · 403 FORBIDDEN(기업 아님)
 * → 403 ACCOUNT_SUSPENDED(정지 기업, 이 검사는 목록에만 있다) → 400 INVALID_INPUT(cursor·size 형식, details.fields).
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

/** 정지 기업의 403 오류 코드. 목록 조회에만 있는 검사이고 다시 보내도 같아 다시 시도 버튼을 두지 않는다. */
export const COMPANY_ACCOUNT_SUSPENDED_CODE = 'ACCOUNT_SUSPENDED';

/**
 * 한 번에 받는 상품 수. backend size 상한(1~100, 기본 20)까지 크게 받아 요청 수를 줄인다.
 * 한 기업의 테스트 상품은 많아야 수십~수백 건이라 보통 한두 번에 끝난다(backend ADR company-product-list).
 */
export const COMPANY_PRODUCT_PAGE_SIZE = 100;

/**
 * 전체 받기에서 이어 받는 최대 쪽 수. 서버가 끝나지 않는 cursor를 돌려줘도 무한히 받지 않게 하는 안전장치다.
 * 100개씩 50쪽(5,000건)이면 선택 칸에 담기에도 이미 많아, 이 한도에 닿는 일은 없는 것으로 본다.
 * 닿으면 받은 만큼만 돌려주지 않고 실패한다(getAllCompanyProducts).
 */
export const COMPANY_PRODUCT_PAGE_LIMIT = 50;

/** 목록 한 쪽 조회 조건. cursor는 이전 응답의 nextCursor를 그대로 넘긴다(불투명 문자열). */
export interface CompanyProductListQuery {
  cursor?: string;
  /** 1~100. 없으면 서버 기본값(20). */
  size?: number;
}

export interface CompanyProductListPage {
  items: CompanyProductListItem[];
  /** 다음 쪽 cursor. null이면 마지막 쪽이다. */
  nextCursor: string | null;
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

function isTimestamp(value: unknown): value is string {
  return isNonEmptyString(value) && Number.isFinite(Date.parse(value));
}

function readListItem(value: unknown): CompanyProductListItem | null {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value.id) ||
    typeof value.name !== 'string' ||
    // 금액은 원 단위 정수(api-convention).
    !Number.isInteger(value.price) ||
    (value.status !== 'listed' && value.status !== 'hidden') ||
    !isTimestamp(value.listedAt) ||
    // hiddenAt은 진열 중이면 null이고 키는 남는다(backend). 내렸는데 null이어도 서버는 끝을 오늘로 보므로 받는다.
    !(value.hiddenAt === null || isTimestamp(value.hiddenAt)) ||
    !isNullableString(value.categoryPath) ||
    !isNullableString(value.mainImageUrl) ||
    !isNullableString(value.productDraftId)
  ) {
    return null;
  }
  return {
    id: value.id,
    name: value.name,
    // Number.isInteger는 타입을 좁히지 않아 위에서 확인한 값을 숫자로 적는다.
    price: value.price as number,
    status: value.status,
    listedAt: value.listedAt,
    hiddenAt: value.hiddenAt,
    // 카테고리 이름이 빈 문자열이면 backend concat_ws가 빈 문자열을 준다(스키마가 막지 않는다). 분류 없음과 같게 null로 둔다.
    categoryPath: value.categoryPath === '' ? null : value.categoryPath,
    mainImageUrl: value.mainImageUrl,
    productDraftId: value.productDraftId,
  };
}

function parseListPage(data: unknown, status: number): CompanyProductListPage {
  if (!isRecord(data) || !Array.isArray(data.items) || !('nextCursor' in data)) {
    throw unexpectedResponseError(status);
  }
  const { nextCursor } = data;
  if (nextCursor !== null && typeof nextCursor !== 'string') throw unexpectedResponseError(status);
  const items: CompanyProductListItem[] = [];
  for (const value of data.items) {
    const item = readListItem(value);
    // 모양이 다른 상품 하나를 빼면 선택 칸에서 상품이 조용히 사라지므로 목록 전체를 형식 오류로 본다.
    if (!item) throw unexpectedResponseError(status);
    items.push(item);
  }
  // 빈 문자열 cursor는 다음 쪽 없음과 같이 다룬다(그대로 보내면 서버가 생략으로 읽어 첫 쪽이 다시 온다).
  return { items, nextCursor: nextCursor ? nextCursor : null };
}

function listPath({ cursor, size }: CompanyProductListQuery): string {
  const params = new URLSearchParams();
  if (cursor) params.set('cursor', cursor);
  if (size !== undefined) params.set('size', String(size));
  const query = params.toString();
  return query ? `${COMPANY_PRODUCTS_PATH}?${query}` : COMPANY_PRODUCTS_PATH;
}

/**
 * 자사 상품 목록 한 쪽(진열 중·내린 상품, listedAt·id 내림차순). 실패하면 ApiError를 던진다.
 * @param signal 화면을 떠나면 요청을 취소하는 데 쓴다(TanStack Query의 signal)
 */
export function getCompanyProductsPage(
  query: CompanyProductListQuery = {},
  signal?: AbortSignal,
): Promise<CompanyProductListPage> {
  return getJson(listPath(query), parseListPage, { signal });
}

/**
 * 자사 상품을 모두 받는다. nextCursor가 null이 될 때까지 받은 cursor를 그대로 보내 이어 받고 순서(최근 진열 먼저)를 지킨다.
 * 상품 선택 칸(대시보드·AI 인사이트 탭)이 모든 상품을 담아야 하고 상품 수가 많지 않아(backend ADR) 첫 쪽만 받거나 "더 보기"를 두지 않는다.
 * 중간 쪽이 실패하면 받아 둔 쪽을 버리고 그 오류로 실패한다(일부 목록으로 상품이 빠진 채 보이지 않게).
 * 이미 받은 cursor가 되돌아오거나(순환) 쪽 수 한도에 닿고도 다음 쪽이 남아 있으면(끝나지 않는 목록, 잘린 목록)
 * UNEXPECTED_RESPONSE로 실패한다. 일부 목록을 정상처럼 돌려주지 않는다.
 */
export async function getAllCompanyProducts(
  signal?: AbortSignal,
): Promise<CompanyProductListItem[]> {
  const products: CompanyProductListItem[] = [];
  const seenCursors = new Set<string>();
  let cursor: string | undefined;
  for (let page = 0; page < COMPANY_PRODUCT_PAGE_LIMIT; page += 1) {
    // 화면을 떠나 취소됐으면 다음 쪽을 부르지 않는다(AbortError로 끝나고 TanStack Query는 이를 오류로 보이지 않는다).
    signal?.throwIfAborted();
    const result = await getCompanyProductsPage(
      { cursor, size: COMPANY_PRODUCT_PAGE_SIZE },
      signal,
    );
    products.push(...result.items);
    if (result.nextCursor === null) return products;
    // 이미 받은 cursor가 다시 오면(A→B→A 같은 순환) 같은 쪽을 계속 받게 되므로 형식 오류로 본다.
    if (seenCursors.has(result.nextCursor)) throw unexpectedResponseError(200);
    seenCursors.add(result.nextCursor);
    cursor = result.nextCursor;
  }
  // 한도까지 받았는데도 다음 쪽이 남았다. 잘린 목록을 정상처럼 보이면 상품이 선택 칸에서 빠지므로 실패로 본다.
  throw unexpectedResponseError(200);
}
