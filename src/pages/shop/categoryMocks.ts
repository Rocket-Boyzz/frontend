import type { AmountUnit, CategoriesResponse, CategoryItem } from '../biz/productCreateTypes';

/*
 * 장보기 분류 목 데이터. GET /categories(백엔드 ROC-173) 응답과 같은 모양이다.
 * 화면은 useShopCategories가 실제 API를 부르고(ROC-36), 이 파일은 테스트와 화면 상태 미리보기(/__dev/screens)만 쓴다.
 *
 * - 대분류·중분류는 백엔드 시드(V12, 새 DB 기준 id)와 같다: 식품(1) → 냉동/간편조리식품·스낵/과자·라면/면류·밀키트·아이스크림/빙수.
 *   naverCategoryCode는 항상 문자열이다. 홈 배너·섹션(homeBanners·homeSections)이 이 코드로 분류를 찾는다.
 * - 소분류(세부) 이름·id·코드는 시드의 43개를 옮기지 않고 메뉴·시트가 소분류를 그리는지 볼 수 있는 예시만 둔다.
 *   그래서 소분류 코드는 'mock-' 값이다. 라면/면류·스낵/과자만 소분류가 있다.
 * - isOpen=false 행은 시드에 없다. 준비 중 규칙(대분류는 "준비 중", 중·소분류는 숨김)을 확인하는 테스트와
 *   Figma 메뉴(187:2086) 미리보기는 SHOP_CATEGORY_MOCKS_WITH_CLOSED를 쓴다.
 * - 상품 등록 화면 목(productCreateMocks)은 가격 통계 예시와 id가 묶여 있어 따로 둔다.
 */

function category(
  id: number,
  parentCategoryId: number | null,
  depth: CategoryItem['depth'],
  name: string,
  sortOrder: number,
  naverCategoryCode: string,
  { isOpen = true, amountUnit = 'g' }: { isOpen?: boolean; amountUnit?: AmountUnit } = {},
): CategoryItem {
  return { id, parentCategoryId, depth, name, isOpen, sortOrder, naverCategoryCode, amountUnit };
}

/** 대분류 식품의 id와 네이버 분류 코드. */
export const FOOD_CATEGORY_ID = 1;

/** 중분류 id(시드 순서). 테스트가 id를 직접 쓰지 않고 이름으로 고르도록 내보낸다. */
export const MIDDLE_CATEGORY_IDS = {
  frozenMeal: 2,
  snack: 3,
  noodle: 4,
  mealKit: 5,
  iceCream: 6,
} as const;

const MAJORS: CategoryItem[] = [category(FOOD_CATEGORY_ID, null, 1, '식품', 0, '50000006')];

const MIDDLES: CategoryItem[] = [
  category(MIDDLE_CATEGORY_IDS.frozenMeal, FOOD_CATEGORY_ID, 2, '냉동/간편조리식품', 0, '50000026'),
  category(MIDDLE_CATEGORY_IDS.snack, FOOD_CATEGORY_ID, 2, '스낵/과자', 1, '50022619'),
  category(MIDDLE_CATEGORY_IDS.noodle, FOOD_CATEGORY_ID, 2, '라면/면류', 2, '50013960'),
  category(MIDDLE_CATEGORY_IDS.mealKit, FOOD_CATEGORY_ID, 2, '밀키트', 3, '50014240'),
  category(MIDDLE_CATEGORY_IDS.iceCream, FOOD_CATEGORY_ID, 2, '아이스크림/빙수', 4, '50023159'),
];

function subCategories(
  parentCategoryId: number,
  firstId: number,
  names: readonly string[],
): CategoryItem[] {
  return names.map((name, index) =>
    category(firstId + index, parentCategoryId, 3, name, index, `mock-${firstId + index}`),
  );
}

const SUBS: CategoryItem[] = [
  ...subCategories(MIDDLE_CATEGORY_IDS.noodle, 7, [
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
  ...subCategories(MIDDLE_CATEGORY_IDS.snack, 17, [
    '스낵',
    '쿠키·비스킷',
    '초콜릿',
    '젤리·사탕',
    '견과·시리얼바',
    '전통과자',
  ]),
];

/** GET /categories 200 응답 예시(시드 모양). depth → sortOrder 순서의 평평한 목록이다. */
export const SHOP_CATEGORY_MOCKS: CategoriesResponse = {
  items: [...MAJORS, ...MIDDLES, ...SUBS],
};

/** 준비 중(isOpen=false) 사례. 실제 시드에는 없고 표시 규칙을 확인하는 데만 쓴다. */
export const CLOSED_MAJOR_IDS = [101, 102] as const;
export const CLOSED_MIDDLE_ID = 90;
export const CLOSED_SUB_ID = 91;

/** SHOP_CATEGORY_MOCKS에 준비 중인 대분류 둘(신선식품·건강식품)과 식품 아래 준비 중 중분류·소분류 하나씩을 더한 응답. */
export const SHOP_CATEGORY_MOCKS_WITH_CLOSED: CategoriesResponse = {
  items: [
    ...MAJORS,
    category(CLOSED_MAJOR_IDS[0], null, 1, '신선식품', 1, 'mock-closed-fresh', { isOpen: false }),
    category(CLOSED_MAJOR_IDS[1], null, 1, '건강식품', 2, 'mock-closed-health', { isOpen: false }),
    ...MIDDLES,
    category(CLOSED_MIDDLE_ID, FOOD_CATEGORY_ID, 2, '준비 중 중분류', 5, 'mock-closed-middle', {
      isOpen: false,
    }),
    ...SUBS,
    category(
      CLOSED_SUB_ID,
      MIDDLE_CATEGORY_IDS.noodle,
      3,
      '준비 중 소분류',
      99,
      'mock-closed-sub',
      {
        isOpen: false,
      },
    ),
  ],
};
