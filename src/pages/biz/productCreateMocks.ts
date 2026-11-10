import type { CategoriesResponse, PriceStatsResponse } from './productCreateTypes';

/*
 * 화면 상태 미리보기(/__dev/screens)와 테스트가 쓰는 예시 값. 실제 화면(/biz/create)은 이 값을 쓰지 않고
 * GET /categories·GET /categories/{id}/price-stats(ROC-44)를 부른다. 상태 미리보기가 Figma 예시 값으로 화면을 그리는 동안만 둔다.
 * 모양은 백엔드 응답과 같다: 카테고리의 amountUnit(g·ml), 가격 통계의 100g(ml)당 가격·amountUnit·methodVersion.
 * 가격 숫자는 Figma 예시 값을 그대로 둔 것이라 실제 100g(ml)당 값이 아니다.
 *
 * 실제 분류 목록은 아직 정하지 않았다(ADR-023·032 제안: 네이버 쇼핑 카테고리를 그대로 씀).
 * 아래 분류 이름은 Figma 예시(과자/떡/베이커리 > 스낵, 대분류 이름은 실제 트리에 맞춰 '식품')와 명세 예시(봉지라면)를 중심으로 몇 개만 둔 임시 값이고,
 * naverCategoryCode는 명세 예시의 자리표시 값을 그대로 넣었다.
 */
const NAVER_CODE_PLACEHOLDER = '50000xxx';

export const MOCK_CATEGORIES: CategoriesResponse = {
  items: [
    {
      id: 1,
      parentCategoryId: null,
      depth: 1,
      name: '식품',
      isOpen: true,
      sortOrder: 1,
      naverCategoryCode: NAVER_CODE_PLACEHOLDER,
      amountUnit: 'g',
    },
    {
      id: 10,
      parentCategoryId: 1,
      depth: 2,
      name: '과자/떡/베이커리',
      isOpen: true,
      sortOrder: 1,
      naverCategoryCode: NAVER_CODE_PLACEHOLDER,
      amountUnit: 'g',
    },
    {
      id: 11,
      parentCategoryId: 1,
      depth: 2,
      name: '면류',
      isOpen: true,
      sortOrder: 2,
      naverCategoryCode: NAVER_CODE_PLACEHOLDER,
      amountUnit: 'g',
    },
    {
      id: 101,
      parentCategoryId: 10,
      depth: 3,
      name: '스낵',
      isOpen: true,
      sortOrder: 1,
      naverCategoryCode: NAVER_CODE_PLACEHOLDER,
      amountUnit: 'g',
    },
    {
      id: 102,
      parentCategoryId: 10,
      depth: 3,
      name: '쿠키',
      isOpen: true,
      sortOrder: 2,
      naverCategoryCode: NAVER_CODE_PLACEHOLDER,
      amountUnit: 'g',
    },
    {
      id: 103,
      parentCategoryId: 10,
      depth: 3,
      name: '떡',
      isOpen: false,
      sortOrder: 3,
      naverCategoryCode: NAVER_CODE_PLACEHOLDER,
      amountUnit: 'g',
    },
    {
      id: 111,
      parentCategoryId: 11,
      depth: 3,
      name: '봉지라면',
      isOpen: true,
      sortOrder: 1,
      naverCategoryCode: NAVER_CODE_PLACEHOLDER,
      amountUnit: 'g',
    },
    {
      id: 112,
      parentCategoryId: 11,
      depth: 3,
      name: '컵라면',
      isOpen: true,
      sortOrder: 2,
      naverCategoryCode: NAVER_CODE_PLACEHOLDER,
      amountUnit: 'g',
    },
    // 1차 분석 목 결과(ROC-41, Figma SCR-018 172:3147 예시의 간편조리식품 > 컵밥, 대분류 이름은 실제 트리에 맞춰 '식품')를 SCR-019에 채울 때 쓴다.
    {
      id: 12,
      parentCategoryId: 1,
      depth: 2,
      name: '간편조리식품',
      isOpen: true,
      sortOrder: 3,
      naverCategoryCode: NAVER_CODE_PLACEHOLDER,
      amountUnit: 'g',
    },
    {
      id: 121,
      parentCategoryId: 12,
      depth: 3,
      name: '컵밥',
      isOpen: true,
      sortOrder: 1,
      naverCategoryCode: NAVER_CODE_PLACEHOLDER,
      amountUnit: 'g',
    },
  ],
};

/**
 * 소분류별 가격 통계 응답. 목록에 없는 소분류는 통계 응답이 없는 것으로 본다(운영자 화면 목의 not-found 상태).
 * 스낵은 Figma 50:347 예시 값, 봉지라면은 명세 예시 값, 쿠키는 표본 부족 예시다.
 */
export const MOCK_PRICE_STATS: Readonly<Record<number, PriceStatsResponse>> = {
  101: {
    categoryId: 101,
    status: 'ok',
    sampleCount: 12,
    medianPrice: 4350,
    p25Price: 1500,
    p75Price: 8900,
    methodVersion: 'v1-per100-median-iqr',
    amountUnit: 'g',
    computedAt: '2026-10-20T00:00:00Z',
  },
  102: {
    categoryId: 102,
    status: 'insufficient',
    sampleCount: 2,
    medianPrice: null,
    p25Price: null,
    p75Price: null,
    methodVersion: 'v1-per100-median-iqr',
    amountUnit: 'g',
    computedAt: '2026-10-20T00:00:00Z',
  },
  111: {
    categoryId: 111,
    status: 'ok',
    sampleCount: 5,
    medianPrice: 5464,
    p25Price: 4480,
    p75Price: 6900,
    methodVersion: 'v1-per100-median-iqr',
    amountUnit: 'g',
    computedAt: '2026-10-20T00:00:00Z',
  },
  // 컵밥: 1차 분석 목 결과의 가격 참고와 같은 값(Figma 172:3236 예시 숫자).
  121: {
    categoryId: 121,
    status: 'ok',
    sampleCount: 12,
    medianPrice: 4200,
    p25Price: 2500,
    p75Price: 6900,
    methodVersion: 'v1-per100-median-iqr',
    amountUnit: 'g',
    computedAt: '2026-10-27T00:00:00Z',
  },
};
