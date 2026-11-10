import type {
  AmountUnit,
  CategoriesResponse,
  CategoryDepth,
  CategoryItem,
  PriceStatsResponse,
} from '../pages/biz/productCreateTypes';
import { unexpectedResponseError } from './apiError';
import { getJson } from './client';

/*
 * 카테고리 API(백엔드 API 명세 §5, backend develop CategoryController·CategoryPriceStatController 기준).
 * - GET /categories: 소비자·기업·운영자. 3단계 전체를 평평한 목록으로 받는다(depth → sortOrder → id 순서).
 * - GET /categories/{categoryId}/price-stats: 기업만(소비자·운영자 403 FORBIDDEN). 세부 카테고리(depth 3)만 조회한다.
 *   오류: 400 NOT_LEAF_CATEGORY·INVALID_INPUT, 404 NOT_FOUND.
 */

export const CATEGORIES_PATH = '/categories';

/**
 * 카테고리 전체 목록(GET /categories) 조회 캐시 키. 상품 생성 도우미(SCR-019)와 운영자 심사 상세(SCR-026)가 같은 캐시를 쓴다.
 * 로그아웃·만료하면 clearQueriesOnSignOut이 다른 캐시와 함께 비운다.
 */
export const CATEGORIES_QUERY_KEY = ['categories'] as const;

/**
 * 분류 목록은 운영 중 거의 바뀌지 않아 화면을 오갈 때마다 다시 받지 않는다. 두 화면이 같은 값을 쓴다.
 * 오류 뒤 "다시 시도"(refetch)는 이 값과 상관없이 바로 다시 받는다.
 */
export const CATEGORIES_STALE_TIME_MS = 10 * 60 * 1000;

/** 세부 카테고리 하나의 가격 참고(GET /categories/{id}/price-stats) 조회 캐시 키. 기업 전용이다. */
export function categoryPriceStatsQueryKey(categoryId: number) {
  return ['categories', categoryId, 'price-stats'] as const;
}

const AMOUNT_UNITS: ReadonlySet<unknown> = new Set<AmountUnit>(['g', 'ml']);
const CATEGORY_DEPTHS: ReadonlySet<unknown> = new Set<CategoryDepth>([1, 2, 3]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isAmountUnit(value: unknown): value is AmountUnit {
  return AMOUNT_UNITS.has(value);
}

function readCategory(value: unknown): CategoryItem | null {
  if (!isRecord(value)) return null;
  const { id, parentCategoryId, depth, name, isOpen, sortOrder, naverCategoryCode, amountUnit } =
    value;
  if (
    typeof id !== 'number' ||
    !(parentCategoryId === null || typeof parentCategoryId === 'number') ||
    !CATEGORY_DEPTHS.has(depth) ||
    typeof name !== 'string' ||
    typeof isOpen !== 'boolean' ||
    typeof sortOrder !== 'number' ||
    !(naverCategoryCode === null || typeof naverCategoryCode === 'string') ||
    !isAmountUnit(amountUnit)
  ) {
    return null;
  }
  return {
    id,
    parentCategoryId,
    depth: depth as CategoryDepth,
    name,
    isOpen,
    sortOrder,
    naverCategoryCode,
    amountUnit,
  };
}

function parseCategories(data: unknown, status: number): CategoriesResponse {
  if (!isRecord(data) || !Array.isArray(data.items)) throw unexpectedResponseError(status);
  const items: CategoryItem[] = [];
  for (const item of data.items) {
    const category = readCategory(item);
    if (!category) throw unexpectedResponseError(status);
    items.push(category);
  }
  return { items };
}

/** 카테고리 전체 목록. 비어 있으면 items가 빈 배열이다. */
export function getCategories(): Promise<CategoriesResponse> {
  return getJson(CATEGORIES_PATH, parseCategories);
}

function readPrice(value: unknown): number | null {
  // 100g(ml)당 원 단위 정수(api-convention 금액 규칙).
  return typeof value === 'number' && Number.isInteger(value) ? value : null;
}

function parsePriceStats(data: unknown, status: number): PriceStatsResponse {
  if (!isRecord(data)) throw unexpectedResponseError(status);
  const { categoryId, sampleCount, methodVersion, computedAt, amountUnit } = data;
  if (
    typeof categoryId !== 'number' ||
    typeof sampleCount !== 'number' ||
    typeof methodVersion !== 'string' ||
    typeof computedAt !== 'string' ||
    !isAmountUnit(amountUnit)
  ) {
    throw unexpectedResponseError(status);
  }
  const base = { categoryId, sampleCount, methodVersion, computedAt, amountUnit };
  const medianPrice = readPrice(data.medianPrice);
  const p25Price = readPrice(data.p25Price);
  const p75Price = readPrice(data.p75Price);

  if (data.status === 'ok') {
    // 가격이 하나라도 빠진 ok는 숫자를 지어낼 수 없어 오류로 본다(ADR-014).
    if (medianPrice === null || p25Price === null || p75Price === null) {
      throw unexpectedResponseError(status);
    }
    return { ...base, status: 'ok', medianPrice, p25Price, p75Price };
  }
  if (data.status === 'insufficient') {
    if (data.medianPrice !== null || data.p25Price !== null || data.p75Price !== null) {
      throw unexpectedResponseError(status);
    }
    return { ...base, status: 'insufficient', medianPrice: null, p25Price: null, p75Price: null };
  }
  throw unexpectedResponseError(status);
}

/** 세부 카테고리(depth 3)의 가격 참고 통계. 가격은 100g(ml)당이고 단위는 응답의 amountUnit이다. */
export function getCategoryPriceStats(categoryId: number): Promise<PriceStatsResponse> {
  return getJson(`${CATEGORIES_PATH}/${categoryId}/price-stats`, parsePriceStats);
}
