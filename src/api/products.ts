import type { ProductDetail, ProductSummary, ProductType } from '../components/shop/productTypes';
import { unexpectedResponseError } from './apiError';
import { getJson } from './client';

/*
 * 장보기 상품 조회 API(백엔드 API 명세 §8, backend develop ShoppingProductController 기준). 필드 이름은 백엔드와 같다.
 * 응답의 productType(existing·upcoming)은 타입에 읽어 두기만 하고 화면은 쓰지 않는다(유형 배지·구분 없음, Figma Guide D21).
 * 호출자는 소비자·운영자. 비회원은 401, 기업은 403이며 가드가 먼저 막는다.
 */

export const PRODUCTS_PATH = '/products';

/** 없거나 내려간(hidden) 상품의 404 오류 코드. */
export const PRODUCT_NOT_FOUND_CODE = 'PRODUCT_NOT_FOUND';

// 8-4-4-4-12 16진수. 백엔드는 형식이 다른 id를 404가 아니라 400 INVALID_INPUT으로 돌려준다.
const PRODUCT_ID_FORMAT = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 상품 id(uuid) 형식인지. 아니면 상세를 요청하지 않고 볼 수 없는 상품으로 처리한다(ROC-32). */
export function isProductId(value: string): boolean {
  return PRODUCT_ID_FORMAT.test(value);
}

export interface ProductListQuery {
  categoryId?: number;
  keyword?: string;
  /** 이전 응답의 nextCursor. 첫 페이지는 비운다. */
  cursor?: string;
  /** 한 페이지 상품 수(1~100, 서버가 검증). 없으면 보내지 않고 서버 기본값(20)을 쓴다. 장보기는 비우고 홈 섹션은 4를 넘긴다. */
  size?: number;
}

export interface ProductListPage {
  items: ProductSummary[];
  /** 다음 페이지 cursor. null이면 다음 페이지가 없다. */
  nextCursor: string | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

/** 상품 유형. 없거나 모르는 값이면 undefined로 두고 응답을 거절하지 않는다(화면이 쓰지 않는 값이라 값이 늘어도 목록이 막히면 안 된다). */
function readProductType(value: unknown): ProductType | undefined {
  return value === 'upcoming' || value === 'existing' ? value : undefined;
}

/** 목록·상세가 함께 쓰는 요약 필드를 확인해 옮긴다. 모양이 다르면 null. */
function readSummary(value: unknown): ProductSummary | null {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value.id) ||
    typeof value.name !== 'string' ||
    // 금액은 원 단위 정수(api-convention). 화면 가격이 곧 이벤트 presentedPrice라 소수·NaN을 받지 않는다.
    !Number.isInteger(value.price) ||
    typeof value.unitLabel !== 'string' ||
    typeof value.categoryId !== 'number'
  ) {
    return null;
  }
  // 대표 이미지가 없는 상품은 주소가 비어 올 수 있다. 화면은 빈 문자열을 자리표시로 그린다.
  const imageUrl = typeof value.imageUrl === 'string' ? value.imageUrl : '';
  const productType = readProductType(value.productType);
  return {
    id: value.id,
    name: value.name,
    // Number.isInteger는 타입을 좁히지 않아 위에서 확인한 값을 숫자로 적는다.
    price: value.price as number,
    unitLabel: value.unitLabel,
    imageUrl,
    categoryId: value.categoryId,
    ...(productType && { productType }),
  };
}

function parseProductListPage(data: unknown, status: number): ProductListPage {
  if (!isRecord(data) || !Array.isArray(data.items)) throw unexpectedResponseError(status);
  const items: ProductSummary[] = [];
  for (const item of data.items) {
    const summary = readSummary(item);
    if (!summary) throw unexpectedResponseError(status);
    items.push(summary);
  }
  const nextCursor = isNonEmptyString(data.nextCursor) ? data.nextCursor : null;
  return { items, nextCursor };
}

function parseProductDetail(data: unknown, status: number): ProductDetail {
  const summary = readSummary(data);
  if (!summary || !isRecord(data) || typeof data.description !== 'string') {
    throw unexpectedResponseError(status);
  }
  return { ...summary, description: data.description };
}

/** 값이 있는 조회 조건만 쿼리 문자열로 만든다. size를 안 주면 보내지 않고 서버 기본값(20)을 쓴다. */
function toListPath({ categoryId, keyword, cursor, size }: ProductListQuery): string {
  const params = new URLSearchParams();
  if (categoryId !== undefined) params.set('categoryId', String(categoryId));
  if (keyword) params.set('keyword', keyword);
  if (cursor) params.set('cursor', cursor);
  if (size !== undefined) params.set('size', String(size));
  const query = params.toString();
  return query ? `${PRODUCTS_PATH}?${query}` : PRODUCTS_PATH;
}

/** 진열 중(listed) 상품 목록 한 페이지. 빈 결과는 items가 빈 배열이다. */
export function getProducts(query: ProductListQuery = {}): Promise<ProductListPage> {
  return getJson(toListPath(query), parseProductListPage);
}

/** 상품 상세. 없거나 내려간 상품은 404 PRODUCT_NOT_FOUND. 조회 이벤트(product_view)는 화면이 따로 보낸다. */
export function getProduct(productId: string): Promise<ProductDetail> {
  return getJson(`${PRODUCTS_PATH}/${encodeURIComponent(productId)}`, parseProductDetail);
}
