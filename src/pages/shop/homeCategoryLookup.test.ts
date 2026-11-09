import { describe, expect, it } from 'vitest';
import type { CategoryItem } from '../biz/productCreateTypes';
import { MIDDLE_CATEGORY_IDS, SHOP_CATEGORY_MOCKS } from './categoryMocks';
import { HOME_BANNER_DEFINITIONS, toHomeBanners } from './homeBanners';
import { HOME_SECTION_DEFINITIONS, resolveHomeSectionTargets } from './homeSections';

/*
 * TC 시나리오 없음: ROC-36 — 홈 배너·섹션은 id가 아니라 네이버 분류 코드로 GET /categories의 실제 분류를 찾는다.
 */

const ITEMS = SHOP_CATEGORY_MOCKS.items;

/** id를 환경마다 다르게 준 목록(기존 DB는 id를 유지하고 새 DB는 시드 순서라 달라질 수 있다). */
function withShiftedIds(items: readonly CategoryItem[], shift: number): CategoryItem[] {
  return items.map((item) => ({
    ...item,
    id: item.id + shift,
    parentCategoryId: item.parentCategoryId === null ? null : item.parentCategoryId + shift,
  }));
}

function close(items: readonly CategoryItem[], id: number): CategoryItem[] {
  return items.map((item) => (item.id === id ? { ...item, isOpen: false } : item));
}

describe('홈 배너의 분류 찾기 (ROC-36)', () => {
  it('ROC-36: 배너 5장은 중분류 5개를 sortOrder 순서대로 가리키고 각각 서로 다른 장보기 분류로 이동한다', () => {
    const banners = toHomeBanners(ITEMS);

    expect(banners.map((banner) => banner.actionLabel)).toEqual([
      '냉동/간편조리식품 둘러보기',
      '스낵/과자 둘러보기',
      '라면/면류 둘러보기',
      '밀키트 둘러보기',
      '아이스크림/빙수 둘러보기',
    ]);
    expect(banners.map((banner) => banner.to)).toEqual(
      Object.values(MIDDLE_CATEGORY_IDS).map((id) => `/shop?categoryId=${id}`),
    );
  });

  it('ROC-36: 배너 문구는 모바일 버튼 문구가 모두 "둘러보기"이고 정의는 코드를 들고 있다', () => {
    expect(HOME_BANNER_DEFINITIONS.map((banner) => banner.naverCategoryCode)).toEqual([
      '50000026',
      '50022619',
      '50013960',
      '50014240',
      '50023159',
    ]);
    expect(toHomeBanners(ITEMS)).toHaveLength(5);
    expect(toHomeBanners(ITEMS).every((banner) => banner.mobileActionLabel === '둘러보기')).toBe(
      true,
    );
  });

  it('ROC-36: id가 다른 환경에서도 같은 코드의 분류로 이동한다', () => {
    const banners = toHomeBanners(withShiftedIds(ITEMS, 1000));

    expect(banners.map((banner) => banner.to)).toEqual(
      Object.values(MIDDLE_CATEGORY_IDS).map((id) => `/shop?categoryId=${id + 1000}`),
    );
  });

  it('ROC-36: 코드를 찾지 못한 배너는 빼서 빈 링크나 다른 분류로 가는 링크를 만들지 않는다', () => {
    const withoutRamen = ITEMS.filter((item) => item.naverCategoryCode !== '50013960');

    const banners = toHomeBanners(withoutRamen);

    expect(banners).toHaveLength(4);
    expect(banners.some((banner) => banner.actionLabel === '라면/면류 둘러보기')).toBe(false);
    expect(banners.every((banner) => /^\/shop\?categoryId=\d+$/.test(banner.to))).toBe(true);
  });

  it('ROC-36: 준비 중(isOpen=false) 분류나 준비 중 대분류 아래 분류의 배너는 뺀다', () => {
    expect(toHomeBanners(close(ITEMS, MIDDLE_CATEGORY_IDS.snack))).toHaveLength(4);
    expect(toHomeBanners(close(ITEMS, 1))).toEqual([]);
  });

  it('ROC-36: 분류 목록이 아직 없으면 배너도 없다', () => {
    expect(toHomeBanners([])).toEqual([]);
  });
});

describe('홈 섹션의 분류 찾기 (ROC-36)', () => {
  it('ROC-192: 섹션 후보 다섯은 배너와 같은 중분류 5개의 실제 분류 id를 가진다', () => {
    const targets = resolveHomeSectionTargets(ITEMS);

    expect(targets.map(({ title, categoryId }) => [title, categoryId])).toEqual([
      ['냉동/간편조리식품', MIDDLE_CATEGORY_IDS.frozenMeal],
      ['스낵/과자', MIDDLE_CATEGORY_IDS.snack],
      ['라면/면류', MIDDLE_CATEGORY_IDS.noodle],
      ['밀키트', MIDDLE_CATEGORY_IDS.mealKit],
      ['아이스크림/빙수', MIDDLE_CATEGORY_IDS.iceCream],
    ]);
    expect(targets.map((target) => target.naverCategoryCode)).toEqual(
      HOME_BANNER_DEFINITIONS.map((banner) => banner.naverCategoryCode),
    );
    expect(targets.map((target) => target.subtitle)).toEqual(
      HOME_SECTION_DEFINITIONS.map((definition) => definition.subtitle),
    );
  });

  it('ROC-36: id가 다른 환경에서도 같은 코드의 분류를 찾는다', () => {
    const targets = resolveHomeSectionTargets(withShiftedIds(ITEMS, 1000));

    expect(targets.map((target) => target.categoryId)).toEqual(
      Object.values(MIDDLE_CATEGORY_IDS).map((id) => id + 1000),
    );
  });

  it('ROC-36: 코드를 찾지 못했거나 준비 중인 섹션은 빼고, 목록이 없으면 섹션도 없다', () => {
    const withoutFrozen = ITEMS.filter((item) => item.naverCategoryCode !== '50000026');

    expect(resolveHomeSectionTargets(withoutFrozen).map((target) => target.title)).toEqual([
      '스낵/과자',
      '라면/면류',
      '밀키트',
      '아이스크림/빙수',
    ]);
    expect(
      resolveHomeSectionTargets(close(ITEMS, MIDDLE_CATEGORY_IDS.noodle)).map(
        (target) => target.title,
      ),
    ).toEqual(['냉동/간편조리식품', '스낵/과자', '밀키트', '아이스크림/빙수']);
    expect(resolveHomeSectionTargets([])).toEqual([]);
  });

  it('ROC-192: 넘긴 후보 순서를 그대로 따른다(섞은 후보의 순서가 섹션 순서가 된다)', () => {
    const reversed = [...HOME_SECTION_DEFINITIONS].reverse();

    expect(resolveHomeSectionTargets(ITEMS, reversed).map((target) => target.title)).toEqual(
      reversed.map((definition) => definition.title),
    );
  });
});

describe('홈 배너·섹션은 중분류만 가리킨다 (ROC-36 검토 반영)', () => {
  /** 라면/면류(50013960)의 단계를 바꾼 목록. 코드는 같지만 중분류가 아니다. */
  function withNoodleDepth(depth: CategoryItem['depth']): CategoryItem[] {
    return ITEMS.map((item) => (item.naverCategoryCode === '50013960' ? { ...item, depth } : item));
  }

  it('ROC-36: 코드의 분류가 중분류(depth 2)가 아니면 배너·섹션에서 뺀다', () => {
    for (const depth of [1, 3] as const) {
      const items = withNoodleDepth(depth);

      expect(toHomeBanners(items).map((banner) => banner.actionLabel)).not.toContain(
        '라면/면류 둘러보기',
      );
      expect(toHomeBanners(items)).toHaveLength(4);
      expect(resolveHomeSectionTargets(items).map((target) => target.title)).not.toContain(
        '라면/면류',
      );
      expect(resolveHomeSectionTargets(items)).toHaveLength(4);
    }
  });
});
