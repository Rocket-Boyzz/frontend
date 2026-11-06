import { findOpenCategoryByNaverCode } from '../../components/shop/categoryTree';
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

/**
 * 홈 상품 섹션 두 개. 섹션은 분류 하나로 정의하고, 섹션 안에서는 출시 예정·기존 상품을 섞어 보여 준다(FR-023).
 * 분류는 홈 배너(homeBanners.ts)의 중분류 중에서 골랐다.
 * 제목·부제는 Figma(96:69·96:115) 문구("20대가 좋아할 신상품"·"함께 비교해 보세요")를 사용자 결정으로 바꾼 문구다.
 */
export const HOME_SECTION_DEFINITIONS: readonly HomeSectionDefinition[] = [
  {
    naverCategoryCode: '50000026',
    title: '냉동/간편조리식품',
    subtitle: '바쁜 날에도 든든한 한 끼를 비교해 보세요',
  },
  {
    naverCategoryCode: '50013960',
    title: '라면/면류',
    subtitle: '국물부터 비빔까지 함께 비교해 보세요',
  },
];

/**
 * 받은 분류 목록에서 섹션마다 코드로 분류를 찾는다. 찾지 못한 섹션(코드가 다른 환경, 준비 중 분류)은 뺀다.
 * 분류 목록이 아직 없으면(불러오는 중·실패) 빈 목록이다.
 */
export function resolveHomeSectionTargets(
  categories: readonly CategoryItem[],
): HomeSectionTarget[] {
  return HOME_SECTION_DEFINITIONS.flatMap((definition) => {
    const category = findOpenCategoryByNaverCode(categories, definition.naverCategoryCode);
    return category ? [{ ...definition, categoryId: category.id }] : [];
  });
}

/** 화면이 그리는 섹션: 분류가 정해진 정의 + 조회한 상품. */
export interface HomeSection extends HomeSectionTarget {
  products: readonly ProductSummary[];
}
