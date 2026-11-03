import type {
  CategoriesResponse,
  CategoryDepth,
  CategoryItem,
} from '../pages/biz/productCreateTypes';
import { unexpectedResponseError } from './apiError';
import { getJson } from './client';

/*
 * 카테고리 목록 API(백엔드 API 명세 §5 #9, backend develop CategoryController 기준). 로그인한 모든 역할이 부른다.
 * 전체가 수십 개라 페이지 없이 평평한 목록(items)으로 온다. 응답의 amountUnit은 쓰는 화면이 없어 옮기지 않는다.
 */

export const CATEGORIES_PATH = '/categories';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isDepth(value: unknown): value is CategoryDepth {
  return value === 1 || value === 2 || value === 3;
}

function readCategory(value: unknown): CategoryItem | null {
  if (
    !isRecord(value) ||
    !Number.isInteger(value.id) ||
    !(value.parentCategoryId === null || Number.isInteger(value.parentCategoryId)) ||
    !isDepth(value.depth) ||
    typeof value.name !== 'string' ||
    typeof value.isOpen !== 'boolean' ||
    !Number.isInteger(value.sortOrder) ||
    !(value.naverCategoryCode === null || typeof value.naverCategoryCode === 'string')
  ) {
    return null;
  }
  return {
    // Number.isInteger는 타입을 좁히지 않아 위에서 확인한 값을 숫자로 적는다.
    id: value.id as number,
    parentCategoryId: value.parentCategoryId as number | null,
    depth: value.depth,
    name: value.name,
    isOpen: value.isOpen,
    sortOrder: value.sortOrder as number,
    naverCategoryCode: value.naverCategoryCode,
  };
}

function parseCategories(data: unknown, status: number): CategoriesResponse {
  if (!isRecord(data) || !Array.isArray(data.items)) throw unexpectedResponseError(status);
  const items: CategoryItem[] = [];
  for (const raw of data.items) {
    const item = readCategory(raw);
    if (!item) throw unexpectedResponseError(status);
    items.push(item);
  }
  return { items };
}

/** 전체 카테고리 목록. */
export function getCategories(): Promise<CategoriesResponse> {
  return getJson(CATEGORIES_PATH, parseCategories);
}
