import { describe, expect, it } from 'vitest';
import { SHOP_CATEGORY_MOCKS } from '../../pages/shop/categoryMocks';
import type { CategoryItem } from '../../pages/biz/productCreateTypes';
import { buildCategoryTree, middleCategoryChips, middleCategoryIdOf } from './categoryTree';

function item(
  id: number,
  parentCategoryId: number | null,
  depth: CategoryItem['depth'],
  name: string,
  sortOrder: number,
  isOpen = true,
): CategoryItem {
  return {
    id,
    parentCategoryId,
    depth,
    name,
    isOpen,
    sortOrder,
    naverCategoryCode: null,
    amountUnit: 'g',
  };
}

describe('categoryTree (ROC-35)', () => {
  it('ROC-35: 평평한 분류 목록을 대분류 → 중분류 → 소분류 3단 트리로 묶는다', () => {
    const tree = buildCategoryTree([
      item(10, 1, 2, '면류', 1),
      item(1, null, 1, '가공식품', 1),
      item(101, 10, 3, '봉지라면', 1),
    ]);

    expect(tree).toHaveLength(1);
    expect(tree[0].category.name).toBe('가공식품');
    expect(tree[0].children.map((node) => node.category.name)).toEqual(['면류']);
    expect(tree[0].children[0].children.map((node) => node.category.name)).toEqual(['봉지라면']);
  });

  it('ROC-35: 같은 단계에서는 sortOrder, 같으면 id 순서로 놓는다', () => {
    const tree = buildCategoryTree([
      item(1, null, 1, '가공식품', 1),
      item(12, 1, 2, 'C', 2),
      item(11, 1, 2, 'B', 2),
      item(10, 1, 2, 'A', 1),
    ]);

    expect(tree[0].children.map((node) => node.category.name)).toEqual(['A', 'B', 'C']);
  });

  it('ROC-35: 부모를 찾을 수 없는 분류는 트리에 넣지 않는다', () => {
    const tree = buildCategoryTree([item(1, null, 1, '가공식품', 1), item(10, 99, 2, '떠돌이', 1)]);

    expect(tree[0].children).toEqual([]);
  });

  it('ROC-35: 분류 칩은 운영 중인 대분류의 중분류만 순서대로 보여 준다', () => {
    const chips = middleCategoryChips([
      item(1, null, 1, '가공식품', 1),
      item(2, null, 1, '신선식품', 2, false),
      item(10, 1, 2, '음료', 2),
      item(11, 1, 2, '라면/면류', 1),
      item(12, 1, 2, '준비 중 분류', 3, false),
      item(20, 2, 2, '과일', 1),
      item(101, 11, 3, '봉지라면', 1),
    ]);

    expect(chips).toEqual([
      { id: 11, name: '라면/면류' },
      { id: 10, name: '음료' },
    ]);
  });

  it('ROC-35: 분류 목 데이터는 GET /categories와 같은 3단 구조이고 가공식품만 운영한다', () => {
    const tree = buildCategoryTree(SHOP_CATEGORY_MOCKS.items);

    expect(tree.map((node) => [node.category.name, node.category.isOpen])).toEqual([
      ['가공식품', true],
      ['신선식품', false],
      ['건강식품', false],
    ]);
    const middles = tree[0].children;
    expect(middles.map((node) => node.category.depth)).toEqual(Array(13).fill(2));
    const ramen = middles.find((node) => node.category.name === '라면/면류');
    expect(ramen?.category.id).toBe(1);
    expect(ramen?.children).toHaveLength(10);
    // 홈 배너·섹션이 쓰는 중분류 id 1~5와 이름이 맞는다.
    expect(
      [1, 2, 3, 4, 5].map((id) => middles.find((node) => node.category.id === id)?.category.name),
    ).toEqual(['라면/면류', '과자/떡/베이커리', '음료', '간편조리식품', '소스/드레싱']);
  });
});

describe('middleCategoryIdOf (ROC-35)', () => {
  const items = SHOP_CATEGORY_MOCKS.items;

  it('ROC-35: 중분류 id는 그대로, 소분류 id는 부모 중분류 id로 바꾼다(분류 칩 표시용)', () => {
    expect(middleCategoryIdOf(items, 1)).toBe(1);
    expect(middleCategoryIdOf(items, 201)).toBe(1);
    expect(middleCategoryIdOf(items, 213)).toBe(2);
  });

  it('ROC-35: 대분류나 없는 id는 칩에 해당하지 않아 null이다', () => {
    expect(middleCategoryIdOf(items, 100)).toBeNull();
    expect(middleCategoryIdOf(items, 99999)).toBeNull();
  });
});
