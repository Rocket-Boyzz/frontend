import type { PriceStatsResponse } from '../biz/productCreateTypes';
import type { ReviewCounts, ReviewDetail, ReviewListItem } from './reviewTypes';

/*
 * ROC-50 목데이터. 실제 화면은 ROC-51부터 API로 그리고, 이 값은 화면 상태 미리보기(dev/screenStates)만 쓴다.
 * 모양은 backend origin/develop 응답과 같고, 상세 수정본은 ADR-033 모양(keyFeatures 있음, companyDescription 없음),
 * 대표 이미지는 url이 있는 모양(BE ROC-175)이다. 값은 Figma SCR-025 142:65·SCR-026 143:166 예시를 옮겼다.
 * 대표 이미지 url은 비워 두어 ProductImage 바탕만 보인다(Figma 이미지 자리의 '닭컵' 글자는 예시 표기, Guide H).
 */

/** 소분류 id → 분류 경로. 실제 화면은 GET /categories로 만든다(ROC-51). */
const MOCK_REVIEW_CATEGORY_PATHS: Readonly<Record<number, string>> = {
  201: '가공식품 > 간편조리식품 > 컵밥',
  202: '가공식품 > 우유/두유/요거트 > 두유',
  203: '가공식품 > 라면/면류 > 두부면',
  102: '가공식품 > 과자/떡/베이커리 > 쿠키',
};

/**
 * 소분류 id → price-stats 응답(ROC-183, 상품 등록 가격 참고와 같은 PriceStatsResponse). 목록에 없는 소분류는 404 PRICE_STATS_NOT_FOUND로 본다.
 * 컵밥은 Figma 143:221 예시 값(중앙값 4,200원 · 25~75% 2,500~6,900원), 쿠키는 상품 등록 목과 같은 표본 부족(2개)이다.
 * 두유·두부면은 Figma 예시 값이 없어 통계 없음으로 둔다(수치를 지어내지 않음).
 */
const MOCK_REVIEW_PRICE_STATS: Readonly<Record<number, PriceStatsResponse>> = {
  201: {
    categoryId: 201,
    status: 'ok',
    sampleCount: 12,
    medianPrice: 4200,
    p25Price: 2500,
    p75Price: 6900,
    methodVersion: 'v1-per100-median-iqr',
    amountUnit: 'g',
    computedAt: '2026-10-27T00:00:00Z',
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
};

/** 목 분류 경로. 분류가 없거나 목에 없는 소분류는 빈 문자열이다. */
export function mockReviewCategoryPath(categoryId: number | null): string {
  return categoryId === null ? '' : (MOCK_REVIEW_CATEGORY_PATHS[categoryId] ?? '');
}

/** 목 price-stats 응답. 없으면 통계 없음(undefined)이다. */
export function mockReviewPriceStats(categoryId: number | null): PriceStatsResponse | undefined {
  return categoryId === null ? undefined : MOCK_REVIEW_PRICE_STATS[categoryId];
}

const GAON = { id: '1f0e8c52-0000-4000-8000-000000000001', name: '가온식품' };
const BAREUN = { id: '1f0e8c52-0000-4000-8000-000000000002', name: '바른식탁' };
const ONEUL = { id: '1f0e8c52-0000-4000-8000-000000000003', name: '오늘제과' };

const CHECKED_PASS = { result: 'pass' as const, hits: [], checkedAt: '2026-10-27T00:55:00Z' };

export const MOCK_REVIEW_DETAILS: readonly ReviewDetail[] = [
  {
    id: '7a1d0c10-0000-4000-8000-000000000001',
    status: 'pending',
    submittedAt: '2026-10-27T01:00:00Z',
    reviewedAt: null,
    reason: null,
    company: GAON,
    productDraftId: '5c2b0a10-0000-4000-8000-000000000001',
    revision: {
      id: '9e3f0b10-0000-4000-8000-000000000001',
      revisionNo: 1,
      name: '매콤 닭가슴살 컵밥',
      categoryId: 201,
      price: 3900,
      totalAmount: null,
      amountUnit: null,
      unitLabel: '250g · 1개',
      keywords: ['닭가슴살', '컵밥'],
      keyFeatures: '간편 조리 / 닭가슴살 사용 / 매콤한 맛',
      description:
        '바쁜 하루에도 간편하게 즐기는 한 끼.\n닭가슴살과 매콤한 맛을 담은 냉동 컵밥입니다.',
      mainProductImageId: '3b8c0d10-0000-4000-8000-000000000001',
      createdAt: '2026-10-27T00:50:00Z',
    },
    mainProductImage: {
      id: '3b8c0d10-0000-4000-8000-000000000001',
      mimeType: 'image/jpeg',
      byteSize: 1_887_437,
      url: '',
    },
    latestProductCheck: CHECKED_PASS,
    history: [],
  },
  {
    id: '7a1d0c10-0000-4000-8000-000000000002',
    status: 'approved',
    submittedAt: '2026-10-27T00:00:00Z',
    reviewedAt: '2026-10-27T02:00:00Z',
    reason: null,
    company: GAON,
    productDraftId: '5c2b0a10-0000-4000-8000-000000000002',
    revision: {
      id: '9e3f0b10-0000-4000-8000-000000000002',
      revisionNo: 1,
      name: '마라 두부면 볶음',
      categoryId: 203,
      price: 4500,
      totalAmount: null,
      amountUnit: null,
      unitLabel: '300g · 1개',
      keywords: ['두부면', '마라'],
      keyFeatures: '두부면 사용 / 얼얼한 마라 맛',
      description: '두부면으로 가볍게 즐기는 마라 볶음면입니다.',
      mainProductImageId: '3b8c0d10-0000-4000-8000-000000000002',
      createdAt: '2026-10-26T23:50:00Z',
    },
    mainProductImage: {
      id: '3b8c0d10-0000-4000-8000-000000000002',
      mimeType: 'image/png',
      byteSize: 1_258_291,
      url: '',
    },
    latestProductCheck: CHECKED_PASS,
    history: [],
  },
  {
    id: '7a1d0c10-0000-4000-8000-000000000003',
    status: 'pending',
    submittedAt: '2026-10-26T23:00:00Z',
    reviewedAt: null,
    reason: null,
    company: BAREUN,
    productDraftId: '5c2b0a10-0000-4000-8000-000000000003',
    revision: {
      id: '9e3f0b10-0000-4000-8000-000000000003',
      revisionNo: 1,
      name: '흑임자 두유 라떼',
      categoryId: 202,
      price: 2500,
      totalAmount: null,
      amountUnit: null,
      unitLabel: '190ml · 1개',
      keywords: ['흑임자', '두유'],
      keyFeatures: '고소한 흑임자 / 무가당',
      description: '비비고 스타일의 고소한 흑임자 두유 라떼입니다.',
      mainProductImageId: '3b8c0d10-0000-4000-8000-000000000003',
      createdAt: '2026-10-26T22:50:00Z',
    },
    mainProductImage: {
      id: '3b8c0d10-0000-4000-8000-000000000003',
      mimeType: 'image/webp',
      byteSize: 734_003,
      url: '',
    },
    // 금지어가 걸린 예시(상품 상세 설명 '비비고').
    latestProductCheck: {
      result: 'fail',
      hits: [{ text: '비비고', field: 'description', start: 0, end: 3 }],
      checkedAt: '2026-10-26T22:55:00Z',
    },
    history: [],
  },
  {
    id: '7a1d0c10-0000-4000-8000-000000000004',
    status: 'rejected',
    submittedAt: '2026-10-26T01:00:00Z',
    reviewedAt: '2026-10-26T03:00:00Z',
    reason:
      '상품 소개의 "혈당 걱정 없는"은 확인되지 않은 효능 표현입니다. 해당 문장을 빼고 다시 요청해 주세요.',
    company: ONEUL,
    productDraftId: '5c2b0a10-0000-4000-8000-000000000004',
    revision: {
      id: '9e3f0b10-0000-4000-8000-000000000005',
      revisionNo: 2,
      name: '저당 초코 그래놀라바',
      categoryId: 102,
      price: 1800,
      totalAmount: null,
      amountUnit: null,
      unitLabel: '40g · 1개',
      keywords: ['그래놀라', '저당'],
      keyFeatures: '당 2g / 통곡물 / 초코',
      description: '혈당 걱정 없는 저당 초코 그래놀라바입니다.',
      mainProductImageId: '3b8c0d10-0000-4000-8000-000000000004',
      createdAt: '2026-10-26T00:50:00Z',
    },
    mainProductImage: {
      id: '3b8c0d10-0000-4000-8000-000000000004',
      mimeType: 'image/jpeg',
      byteSize: 954_204,
      url: '',
    },
    latestProductCheck: CHECKED_PASS,
    // 반려 뒤 다시 보낸 요청(재요청) 예시.
    history: [
      {
        id: '7a1d0c10-0000-4000-8000-000000000000',
        status: 'rejected',
        reason: '대표 이미지에 브랜드 로고가 보입니다. 로고가 없는 이미지로 바꿔 주세요.',
        submittedAt: '2026-10-25T01:00:00Z',
        reviewedAt: '2026-10-25T03:00:00Z',
      },
    ],
  },
];

/** 목록 응답 항목. 요청일 내림차순(백엔드 정렬). */
export const MOCK_REVIEW_LIST: readonly ReviewListItem[] = MOCK_REVIEW_DETAILS.map((detail) => ({
  id: detail.id,
  company: detail.company,
  productName: detail.revision.name,
  status: detail.status,
  submittedAt: detail.submittedAt,
})).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));

/** 상태별 건수(BE ROC-176 예시 모양). 목록 목데이터에서 세어 목록과 숫자가 맞게 한다. */
export const MOCK_REVIEW_COUNTS: ReviewCounts = {
  pending: MOCK_REVIEW_LIST.filter((item) => item.status === 'pending').length,
  approved: MOCK_REVIEW_LIST.filter((item) => item.status === 'approved').length,
  rejected: MOCK_REVIEW_LIST.filter((item) => item.status === 'rejected').length,
};
