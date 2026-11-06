import { describe, expect, it } from 'vitest';
import {
  FOOD_CATEGORY_ID,
  MIDDLE_CATEGORY_IDS,
  SHOP_CATEGORY_MOCKS,
  SHOP_CATEGORY_MOCKS_WITH_CLOSED,
} from '../../pages/shop/categoryMocks';
import type { CategoryItem } from '../../pages/biz/productCreateTypes';
import {
  buildCategoryTree,
  findOpenCategoryByNaverCode,
  middleCategoryChips,
  middleCategoryIdOf,
} from './categoryTree';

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

  it('ROC-36: 분류 목 데이터는 GET /categories 시드와 같은 3단 구조이고 식품 하나, 중분류 5개다', () => {
    const tree = buildCategoryTree(SHOP_CATEGORY_MOCKS.items);

    expect(tree.map((node) => [node.category.name, node.category.isOpen])).toEqual([
      ['식품', true],
    ]);
    const middles = tree[0].children;
    expect(middles.map((node) => node.category.depth)).toEqual(Array(5).fill(2));
    expect(middles.map((node) => node.category.name)).toEqual([
      '냉동/간편조리식품',
      '스낵/과자',
      '라면/면류',
      '밀키트',
      '아이스크림/빙수',
    ]);
    expect(middles.map((node) => node.category.naverCategoryCode)).toEqual([
      '50000026',
      '50022619',
      '50013960',
      '50014240',
      '50023159',
    ]);
    expect(middles.find((node) => node.category.name === '라면/면류')?.children).toHaveLength(10);
  });

  it('ROC-36: 준비 중 사례가 든 목 데이터에서도 칩은 운영 중인 식품의 운영 중인 중분류 5개뿐이다', () => {
    const chips = middleCategoryChips(SHOP_CATEGORY_MOCKS_WITH_CLOSED.items);

    expect(chips.map((chip) => chip.name)).toEqual([
      '냉동/간편조리식품',
      '스낵/과자',
      '라면/면류',
      '밀키트',
      '아이스크림/빙수',
    ]);
  });
});

describe('middleCategoryIdOf (ROC-35)', () => {
  const items = SHOP_CATEGORY_MOCKS.items;

  it('ROC-35: 중분류 id는 그대로, 소분류 id는 부모 중분류 id로 바꾼다(분류 칩 표시용)', () => {
    expect(middleCategoryIdOf(items, MIDDLE_CATEGORY_IDS.noodle)).toBe(MIDDLE_CATEGORY_IDS.noodle);
    expect(middleCategoryIdOf(items, 7)).toBe(MIDDLE_CATEGORY_IDS.noodle);
    expect(middleCategoryIdOf(items, 20)).toBe(MIDDLE_CATEGORY_IDS.snack);
  });

  it('ROC-35: 대분류나 없는 id는 칩에 해당하지 않아 null이다(대분류 id로 들어오면 선택된 칩이 없다)', () => {
    expect(middleCategoryIdOf(items, FOOD_CATEGORY_ID)).toBeNull();
    expect(middleCategoryIdOf(items, 99999)).toBeNull();
  });
});

describe('findOpenCategoryByNaverCode (ROC-36)', () => {
  const items = SHOP_CATEGORY_MOCKS.items;

  it('ROC-36: 네이버 분류 코드로 그 분류를 찾는다', () => {
    expect(findOpenCategoryByNaverCode(items, '50013960')?.id).toBe(MIDDLE_CATEGORY_IDS.noodle);
    expect(findOpenCategoryByNaverCode(items, '50000006')?.id).toBe(FOOD_CATEGORY_ID);
  });

  it('ROC-36: 코드가 없으면 undefined다', () => {
    expect(findOpenCategoryByNaverCode(items, '00000000')).toBeUndefined();
    expect(findOpenCategoryByNaverCode([], '50013960')).toBeUndefined();
  });

  it('ROC-36: 그 분류나 위쪽 분류가 준비 중이면 찾지 못한 것으로 본다', () => {
    const closeId = (id: number) =>
      items.map((entry) => (entry.id === id ? { ...entry, isOpen: false } : entry));

    expect(
      findOpenCategoryByNaverCode(closeId(MIDDLE_CATEGORY_IDS.noodle), '50013960'),
    ).toBeUndefined();
    expect(findOpenCategoryByNaverCode(closeId(FOOD_CATEGORY_ID), '50013960')).toBeUndefined();
    expect(findOpenCategoryByNaverCode(closeId(MIDDLE_CATEGORY_IDS.snack), '50013960')?.id).toBe(
      MIDDLE_CATEGORY_IDS.noodle,
    );
  });

  it('ROC-36: 부모를 찾을 수 없는 분류는 찾지 못한 것으로 본다(메뉴에도 나오지 않는다)', () => {
    const orphan = items.filter((entry) => entry.id !== FOOD_CATEGORY_ID);

    expect(findOpenCategoryByNaverCode(orphan, '50013960')).toBeUndefined();
  });
});

describe('findOpenCategoryByNaverCode depth 조건 (ROC-36 검토 반영)', () => {
  const items = SHOP_CATEGORY_MOCKS.items;

  it('ROC-36: depth를 주면 그 단계의 분류만 찾는다(대분류·소분류 코드는 중분류로 찾지 못한다)', () => {
    expect(findOpenCategoryByNaverCode(items, '50013960', { depth: 2 })?.id).toBe(
      MIDDLE_CATEGORY_IDS.noodle,
    );
    expect(findOpenCategoryByNaverCode(items, '50000006', { depth: 2 })).toBeUndefined();
    expect(findOpenCategoryByNaverCode(items, 'mock-7', { depth: 2 })).toBeUndefined();
    expect(findOpenCategoryByNaverCode(items, 'mock-7', { depth: 3 })?.id).toBe(7);
  });

  it('ROC-36: depth를 주지 않으면 단계와 관계없이 찾는다', () => {
    expect(findOpenCategoryByNaverCode(items, '50000006')?.id).toBe(FOOD_CATEGORY_ID);
    expect(findOpenCategoryByNaverCode(items, 'mock-7')?.id).toBe(7);
  });
});
