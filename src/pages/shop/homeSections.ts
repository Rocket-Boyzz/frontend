import type { ProductSummary } from '../../components/shop/productTypes';

/** 홈 섹션 하나에 보여 줄 상품 수. 데스크톱 4개(1줄), 모바일은 앞의 2개만 보인다(96:69·102:974). */
export const HOME_SECTION_SIZE = 4;

export interface HomeSectionDefinition {
  /** 섹션이 보여 줄 분류 id. 상품 목록 조회와 "전체보기" 이동에 쓴다. */
  categoryId: number;
  title: string;
  subtitle: string;
}

/**
 * 홈 상품 섹션 두 개. 섹션은 분류 하나로 정의하고, 섹션 안에서는 출시 예정·기존 상품을 섞어 보여 준다(FR-023).
 * 분류는 홈 배너(homeBanners.ts)의 분류 중에서 골랐고, id는 분류 목 데이터(categoryMocks)의 중분류 id이고, 실제 GET /categories와 맞춰야 한다.
 * 제목·부제는 Figma(96:69·96:115) 문구("20대가 좋아할 신상품"·"함께 비교해 보세요")를 사용자 결정으로 바꾼 문구다.
 */
export const HOME_SECTION_DEFINITIONS: readonly HomeSectionDefinition[] = [
  {
    categoryId: 4,
    title: '간편조리식품',
    subtitle: '바쁜 날에도 든든한 한 끼를 비교해 보세요',
  },
  {
    categoryId: 1,
    title: '라면/면류',
    subtitle: '국물부터 비빔까지 함께 비교해 보세요',
  },
];

/** 화면이 그리는 섹션: 정의 + 조회한 상품. */
export interface HomeSection extends HomeSectionDefinition {
  products: readonly ProductSummary[];
}
