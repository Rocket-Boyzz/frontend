import { createUuidV4 } from '../../utils/uuid';
import type {
  CategoriesResponse,
  PriceStatsResponse,
  ProductImageResponse,
} from './productCreateTypes';

/*
 * ROC-43 목데이터. API를 부르지 않고 화면만 그리기 위한 값이며, ROC-44에서 실제 조회로 바꾸고 이 파일을 지운다.
 * 모양은 백엔드 API 명세서(초안)의 GET /categories, GET /categories/{id}/price-stats 응답과 같다.
 *
 * 실제 분류 목록은 아직 정하지 않았다(ADR-023·032 제안: 네이버 쇼핑 카테고리를 그대로 씀).
 * 아래 분류 이름은 Figma 예시(가공식품 > 과자/떡/베이커리 > 스낵)와 명세 예시(봉지라면)를 중심으로 몇 개만 둔 임시 값이고,
 * naverCategoryCode는 명세 예시의 자리표시 값을 그대로 넣었다.
 */
const NAVER_CODE_PLACEHOLDER = '50000xxx';

export const MOCK_CATEGORIES: CategoriesResponse = {
  items: [
    {
      id: 1,
      parentCategoryId: null,
      depth: 1,
      name: '가공식품',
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
    // 1차 분석 목 결과(ROC-41, Figma SCR-018 172:3147 예시 '가공식품 > 간편조리식품 > 컵밥')를 SCR-019에 채울 때 쓴다.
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
 * 소분류별 가격 통계 응답. 목록에 없는 소분류는 404 PRICE_STATS_NOT_FOUND로 본다.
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

/** 목 업로드가 끝나기까지 시간. 업로드 중 상태를 화면에서 볼 수 있게 짧게 기다린다. */
const MOCK_UPLOAD_DELAY_MS = 600;

/**
 * POST /api/v1/product-images 목(ROC-45). 항상 성공하고 201 응답 모양을 돌려준다. ROC-46에서 실제 업로드로 바꾼다.
 * 실패(502 UPLOAD_FAILED) 모양은 화면 상태 미리보기(/__dev/screens)에서 본다.
 * url은 비워 두고 화면은 로컬 미리보기 주소를 쓴다.
 */
export function mockUploadProductImage(file: File): Promise<ProductImageResponse> {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({
        id: createUuidV4(),
        imageType: 'upload',
        mimeType: file.type,
        byteSize: file.size,
        url: '',
        createdAt: new Date().toISOString(),
      });
    }, MOCK_UPLOAD_DELAY_MS);
  });
}
