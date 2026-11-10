import { describe, expect, it } from 'vitest';
import type { CategoryItem } from '../biz/productCreateTypes';
import { MIDDLE_CATEGORY_IDS, SHOP_CATEGORY_MOCKS } from './categoryMocks';
import { findProductCategory } from './productCategoryPath';

/*
 * TC 시나리오 없음: ROC-241 — 상품 상세의 분류 경로(대 > 중 > 소)와 중분류 이름을 GET /categories 목록에서 categoryId로 찾는다.
 */

const ITEMS = SHOP_CATEGORY_MOCKS.items;

function idOf(name: string): number {
  const found = ITEMS.find((item) => item.name === name);
  if (!found) throw new Error(`목 데이터에 ${name} 분류가 없다`);
  return found.id;
}

describe('상품 상세의 분류 찾기 (ROC-241)', () => {
  it('ROC-241: 소분류 id로 대 > 중 > 소 경로와 중분류 이름을 찾는다', () => {
    expect(findProductCategory(ITEMS, idOf('컵라면'))).toEqual({
      path: ['식품', '라면/면류', '컵라면'],
      middleName: '라면/면류',
    });
  });

  it('ROC-241: 준비 중(isOpen=false)인 분류에 속한 상품도 이름은 찾는다', () => {
    const closed = ITEMS.map((item) =>
      item.id === MIDDLE_CATEGORY_IDS.noodle ? { ...item, isOpen: false } : item,
    );

    expect(findProductCategory(closed, idOf('컵라면'))?.path).toEqual([
      '식품',
      '라면/면류',
      '컵라면',
    ]);
  });

  it('ROC-241: 중분류 id면 대 > 중 경로를 낸다', () => {
    expect(findProductCategory(ITEMS, MIDDLE_CATEGORY_IDS.snack)).toEqual({
      path: ['식품', '스낵/과자'],
      middleName: '스낵/과자',
    });
  });

  it('ROC-241: 대분류 id면 중분류 이름 없이 대분류만 낸다', () => {
    expect(findProductCategory(ITEMS, idOf('식품'))).toEqual({
      path: ['식품'],
      middleName: undefined,
    });
  });

  it('ROC-241: 목록에 없는 id는 undefined다', () => {
    expect(findProductCategory(ITEMS, 9999)).toBeUndefined();
    expect(findProductCategory([], idOf('컵라면'))).toBeUndefined();
  });

  it('ROC-241: 위쪽 분류가 목록에 없으면(경로가 끊기면) undefined다', () => {
    const withoutMiddle = ITEMS.filter((item) => item.id !== MIDDLE_CATEGORY_IDS.noodle);

    expect(findProductCategory(withoutMiddle, idOf('컵라면'))).toBeUndefined();
  });

  it('ROC-241: 부모가 서로를 가리키는 잘못된 목록에도 멈춘다', () => {
    const loop: CategoryItem[] = [
      { ...ITEMS[0], id: 1, parentCategoryId: 2, depth: 3 },
      { ...ITEMS[0], id: 2, parentCategoryId: 1, depth: 2 },
    ];

    expect(findProductCategory(loop, 1)).toBeUndefined();
  });
});
