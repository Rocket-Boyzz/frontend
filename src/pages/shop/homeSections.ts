import { findHomeCategory } from './homeCategoryLookup';
import type { ProductSummary } from '../../components/shop/productTypes';
import type { CategoryItem } from '../biz/productCreateTypes';

/** 홈 섹션 하나에 보여 줄 상품 수. 데스크톱 4개(1줄), 모바일은 앞의 2개만 보인다(96:69·102:974). */
export const HOME_SECTION_SIZE = 4;

export interface HomeSectionDefinition {
  /** 섹션이 보여 줄 중분류의 네이버 분류 코드. id는 환경마다 다를 수 있어 코드로 분류를 찾는다(resolveHomeSectionTargets). */
  naverCategoryCode: string;
  title: string;
  subtitle: string;
}

/** 분류 목록에서 코드로 찾은 실제 분류가 붙은 섹션. 상품 목록 조회와 "전체보기" 이동에 categoryId를 쓴다. */
export interface HomeSectionTarget extends HomeSectionDefinition {
  categoryId: number;
}

/** 홈에 한 번에 보여 주는 상품 섹션 수. 후보(HOME_SECTION_DEFINITIONS) 중에서 이 개수만큼 무작위로 고른다. */
export const HOME_SECTION_COUNT = 2;

/**
 * 홈 상품 섹션 후보 5개. 홈 배너(homeBanners.ts)와 같은 중분류 5개이고 배너와 같은 순서다.
 * 화면은 후보 중 HOME_SECTION_COUNT개를 겹치지 않게 무작위로 골라(화면이 열릴 때 한 번, useHomeSections) 섹션으로 그린다.
 * 섹션 하나는 분류 하나이고, 섹션 안에서는 출시 예정·기존 상품을 섞어 보여 준다(FR-023).
 * 제목은 중분류 이름이다. 부제는 기존 두 개(냉동/간편조리식품·라면/면류)만 정해진 문구이고, 나머지 세 개는 같은 톤으로 쓴 임시 문구라 기획 확인 뒤 바꾼다.
 */
export const HOME_SECTION_DEFINITIONS: readonly HomeSectionDefinition[] = [
  {
    naverCategoryCode: '50000026',
    title: '냉동/간편조리식품',
    subtitle: '바쁜 날에도 든든한 한 끼를 비교해 보세요',
  },
  {
    // 임시 문구
    naverCategoryCode: '50022619',
    title: '스낵/과자',
    subtitle: '출출할 때 바삭한 한입을 함께 비교해 보세요',
  },
  {
    naverCategoryCode: '50013960',
    title: '라면/면류',
    subtitle: '국물부터 비빔까지 함께 비교해 보세요',
  },
  {
    // 임시 문구
    naverCategoryCode: '50014240',
    title: '밀키트',
    subtitle: '손질 없이 차리는 근사한 한 상을 비교해 보세요',
  },
  {
    // 임시 문구
    naverCategoryCode: '50023159',
    title: '아이스크림/빙수',
    subtitle: '시원하고 달콤한 한 입을 함께 비교해 보세요',
  },
];

/**
 * 후보를 무작위 순서로 섞는다(Fisher-Yates, 위에서부터 i = n-1 → 1에 대해 j = floor(random() * (i + 1))와 자리를 바꾼다).
 * random은 0 이상 1 미만을 돌려주는 함수다. 기본은 Math.random이고, 테스트는 값을 정해 둔 함수를 넘겨 결과를 고정한다.
 * 앞의 HOME_SECTION_COUNT개가 먼저 쓰이고 나머지는 앞 섹션 상품이 없을 때 순서대로 대신 쓴다.
 */
export function shuffleHomeSectionDefinitions(
  random: () => number = Math.random,
  definitions: readonly HomeSectionDefinition[] = HOME_SECTION_DEFINITIONS,
): HomeSectionDefinition[] {
  const shuffled = [...definitions];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

/**
 * 받은 분류 목록에서 후보마다 코드로 분류를 찾는다. 찾지 못한 후보(코드가 다른 환경, 준비 중 분류)는 뺀다.
 * 결과는 definitions의 순서를 그대로 따르므로, 섞은 후보(shuffleHomeSectionDefinitions)를 넘기면 그 순서의 후보 목록이다.
 * 분류 목록이 아직 없으면(불러오는 중·실패) 빈 목록이다.
 */
export function resolveHomeSectionTargets(
  categories: readonly CategoryItem[],
  definitions: readonly HomeSectionDefinition[] = HOME_SECTION_DEFINITIONS,
): HomeSectionTarget[] {
  return definitions.flatMap((definition) => {
    const category = findHomeCategory(categories, definition.naverCategoryCode);
    return category ? [{ ...definition, categoryId: category.id }] : [];
  });
}

/** 화면이 그리는 섹션: 분류가 정해진 정의 + 조회한 상품. */
export interface HomeSection extends HomeSectionTarget {
  products: readonly ProductSummary[];
  /**
   * 상품을 아직 받지 못했다(불러오는 중이거나 실패해 다시 받는 중). true이면 화면은 섹션을 숨기지 않고 섹션 자리표시를 그린다.
   * 없으면 받은 섹션이다(상품이 0개여도 받은 것이다).
   */
  isLoading?: boolean;
}
