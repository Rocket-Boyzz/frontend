import type { AmountUnit, CategoriesResponse, CategoryItem } from '../biz/productCreateTypes';

/*
 * 장보기 분류 목 데이터(ROC-35). GET /categories(백엔드 ROC-173) 응답과 같은 모양이다.
 * 연동(ROC-36)에서 useShopCategories가 API 응답으로 바꾼다.
 *
 * - 이름·순서는 Figma 카테고리 메뉴(185:107·187:2159)의 예시다. 소분류 이름은 네이버 분류 목록을 확보하면 바뀐다(Figma 설명).
 * - 중분류 id 1~5(라면/면류·과자/떡/베이커리·음료·간편조리식품·소스/드레싱)는 홈 배너·섹션·장보기 개발용 예시(DEV_CATEGORIES)와 같은 값이다.
 *   실제 GET /categories의 id와 맞춰야 한다(홈 상품 섹션 ADR "확인 필요").
 * - 상품 등록 화면 목(productCreateMocks)은 가격 통계 예시와 id가 묶여 있어(가공식품이 id 1) 따로 둔다.
 */

function category(
  id: number,
  parentCategoryId: number | null,
  depth: CategoryItem['depth'],
  name: string,
  sortOrder: number,
  { isOpen = true, amountUnit = 'g' }: { isOpen?: boolean; amountUnit?: AmountUnit } = {},
): CategoryItem {
  // 네이버 분류 코드는 아직 값이 없는 행처럼 null로 둔다(backend ADR 2026-11-03-category-list-api).
  return {
    id,
    parentCategoryId,
    depth,
    name,
    isOpen,
    sortOrder,
    naverCategoryCode: null,
    amountUnit,
  };
}

/** 대분류. 지금은 가공식품만 운영하고 나머지는 "준비 중"이다(Figma 187:2086). */
const PROCESSED_FOOD_ID = 100;

const MAJORS: CategoryItem[] = [
  category(PROCESSED_FOOD_ID, null, 1, '가공식품', 1),
  category(101, null, 1, '신선식품', 2, { isOpen: false }),
  category(102, null, 1, '건강식품', 3, { isOpen: false }),
];

/** 중분류(네이버 가공식품 기준). 순서는 Figma 메뉴 순서다. */
const MIDDLES: CategoryItem[] = [
  category(6, PROCESSED_FOOD_ID, 2, '생수/탄산수', 1, { amountUnit: 'ml' }),
  category(7, PROCESSED_FOOD_ID, 2, '커피/차류', 2, { amountUnit: 'ml' }),
  category(3, PROCESSED_FOOD_ID, 2, '음료', 3, { amountUnit: 'ml' }),
  category(8, PROCESSED_FOOD_ID, 2, '우유/두유/요거트', 4, { amountUnit: 'ml' }),
  category(9, PROCESSED_FOOD_ID, 2, '치즈/유가공품', 5),
  category(10, PROCESSED_FOOD_ID, 2, '밀키트', 6),
  category(4, PROCESSED_FOOD_ID, 2, '간편조리식품', 7),
  category(1, PROCESSED_FOOD_ID, 2, '라면/면류', 8),
  category(2, PROCESSED_FOOD_ID, 2, '과자/떡/베이커리', 9),
  category(5, PROCESSED_FOOD_ID, 2, '소스/드레싱', 10),
  category(11, PROCESSED_FOOD_ID, 2, '잼/시럽', 11),
  category(12, PROCESSED_FOOD_ID, 2, '장류', 12),
  category(13, PROCESSED_FOOD_ID, 2, '조미료', 13),
];

/** 소분류. Figma에 소분류가 있는 중분류(라면/면류, 과자/떡/베이커리)만 둔다. */
function subCategories(
  parentCategoryId: number,
  firstId: number,
  names: readonly string[],
): CategoryItem[] {
  return names.map((name, index) =>
    category(firstId + index, parentCategoryId, 3, name, index + 1),
  );
}

const SUBS: CategoryItem[] = [
  ...subCategories(1, 201, [
    '봉지라면',
    '컵라면',
    '비빔면',
    '냉면',
    '짜장면',
    '우동',
    '쌀국수',
    '파스타면',
    '두부면',
    '소면·국수',
  ]),
  ...subCategories(2, 211, [
    '스낵',
    '쿠키·비스킷',
    '초콜릿',
    '젤리·사탕',
    '떡',
    '빵·베이커리',
    '견과·시리얼바',
    '전통과자',
  ]),
];

/** GET /categories 200 응답 예시. depth → sortOrder 순서의 평평한 목록이다. */
export const SHOP_CATEGORY_MOCKS: CategoriesResponse = {
  items: [...MAJORS, ...MIDDLES, ...SUBS],
};
