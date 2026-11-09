import type { CategoryItem } from '../../pages/biz/productCreateTypes';
import type { ProductCategory } from './productTypes';

/** 분류 트리의 한 칸. 대분류(depth 1) → 중분류(2) → 소분류(3) 순서로 children이 이어진다. */
export interface CategoryNode {
  category: CategoryItem;
  children: readonly CategoryNode[];
}

function byOrder(a: CategoryItem, b: CategoryItem): number {
  return a.sortOrder - b.sortOrder || a.id - b.id;
}

/**
 * GET /categories의 평평한 목록을 3단 트리로 묶는다(공통 ADR-023). 같은 단계는 sortOrder, id 순서로 놓는다.
 * 부모를 찾을 수 없는 항목은 어디에도 넣지 않는다.
 */
export function buildCategoryTree(items: readonly CategoryItem[]): CategoryNode[] {
  const childrenByParent = new Map<number, CategoryItem[]>();
  for (const item of items) {
    if (item.parentCategoryId === null) continue;
    const siblings = childrenByParent.get(item.parentCategoryId) ?? [];
    siblings.push(item);
    childrenByParent.set(item.parentCategoryId, siblings);
  }

  function toNode(category: CategoryItem): CategoryNode {
    const children = (childrenByParent.get(category.id) ?? []).toSorted(byOrder).map(toNode);
    return { category, children };
  }

  return items
    .filter((item) => item.parentCategoryId === null)
    .toSorted(byOrder)
    .map(toNode);
}

/**
 * 장보기 분류 칩(결정 D3: 네이버 중분류). 운영 중인(isOpen) 대분류의 운영 중인 중분류만 순서대로 낸다.
 * "준비 중" 분류는 칩으로 고를 수 없어 뺀다.
 */
export function middleCategoryChips(items: readonly CategoryItem[]): ProductCategory[] {
  return buildCategoryTree(items)
    .filter((major) => major.category.isOpen)
    .flatMap((major) => major.children)
    .filter((middle) => middle.category.isOpen)
    .map(({ category }) => ({ id: category.id, name: category.name }));
}

/** 운영 중인(isOpen) 하위 분류만. "준비 중"인 중분류·소분류는 메뉴에 보이지 않는다. */
export function openChildren(node: CategoryNode): CategoryNode[] {
  return node.children.filter((child) => child.category.isOpen);
}

/**
 * 카테고리 메뉴에서 소분류를 보여 줄 중분류. 고른 중분류가 있으면 그것을,
 * 없으면 소분류가 있는 첫 중분류(Figma 홈 187:1756의 라면/면류)를, 그것도 없으면 첫 중분류를 쓴다.
 */
export function pickActiveMiddle(
  middles: readonly CategoryNode[],
  activeId: number | undefined,
): CategoryNode | undefined {
  return (
    middles.find((middle) => middle.category.id === activeId) ??
    middles.find((middle) => openChildren(middle).length > 0) ??
    middles[0]
  );
}

/**
 * 분류 칩에서 고른 것으로 표시할 중분류 id. 중분류는 그대로, 소분류는 부모 중분류로 바꾼다.
 * 대분류이거나 목록에 없는 id는 칩에 해당하는 것이 없어 null이다.
 */
export function middleCategoryIdOf(
  items: readonly CategoryItem[],
  categoryId: number,
): number | null {
  const category = items.find((item) => item.id === categoryId);
  if (category?.depth === 2) return category.id;
  if (category?.depth === 3) return category.parentCategoryId;
  return null;
}

/**
 * 네이버 분류 코드로 운영 중인 분류를 찾는다. 홈 배너·섹션은 환경마다 다를 수 있는 id 대신 코드로 분류를 정한다.
 * 그 분류와 위쪽 분류가 모두 isOpen이어야 찾은 것으로 본다(준비 중 분류는 메뉴·칩에서도 빠진다). 없으면 undefined.
 * depth를 주면 그 단계의 분류만 찾는다(코드는 분류마다 다르지만 대분류·소분류 코드를 잘못 넣은 경우를 걸러 낸다).
 */
export function findOpenCategoryByNaverCode(
  items: readonly CategoryItem[],
  naverCategoryCode: string,
  { depth }: { depth?: CategoryItem['depth'] } = {},
): CategoryItem | undefined {
  const found = items.find(
    (item) =>
      item.naverCategoryCode === naverCategoryCode && (depth === undefined || item.depth === depth),
  );
  let current = found;
  while (current) {
    if (!current.isOpen) return undefined;
    if (current.parentCategoryId === null) return found;
    const parentId: number = current.parentCategoryId;
    current = items.find((item) => item.id === parentId);
  }
  // 코드가 없거나 부모를 찾을 수 없는 분류(메뉴에도 나오지 않는다).
  return undefined;
}

/**
 * 장보기 소분류 패널(ROC-232)에 보일 소분류. 고른 중분류와 위쪽 대분류가 운영 중(isOpen)일 때만 그 중분류의
 * 운영 중인 소분류를 sortOrder, id 순서로 낸다. "준비 중" 소분류는 칩으로 고를 수 없어 뺀다(ROC-35).
 * 중분류가 없거나 중분류가 아닌 id, 열린 소분류가 하나도 없는 중분류는 빈 목록이다.
 */
export function subcategoryChips(
  items: readonly CategoryItem[],
  middleCategoryId: number | null,
): ProductCategory[] {
  if (middleCategoryId === null) return [];
  const middle = buildCategoryTree(items)
    .filter((major) => major.category.isOpen)
    .flatMap((major) => major.children)
    .find((node) => node.category.id === middleCategoryId && node.category.isOpen);
  if (!middle) return [];
  return openChildren(middle).map(({ category }) => ({ id: category.id, name: category.name }));
}

/** 분류 id가 소분류(depth 3)면 그 id, 아니면 null. 패널에서 선택 표시할 소분류를 정할 때 쓴다. */
export function subcategoryIdOf(
  items: readonly CategoryItem[],
  categoryId: number | null,
): number | null {
  if (categoryId === null) return null;
  return items.find((item) => item.id === categoryId)?.depth === 3 ? categoryId : null;
}
