import { joinCompanyProductRows } from './companyProductRows';
import type {
  CompanyProductListItem,
  ProductDraftDetail,
  ProductDraftRevision,
  ProductDraftListItem,
  ProductDraftReview,
} from './companyProductTypes';

/*
 * 기업 상품·진열 요청 관리(SCR-016)·반려 상품 재요청(SCR-022)의 목 데이터(ROC-47). 연동(ROC-48)에서 API 응답으로 바꾼다.
 * 상품명·가격·날짜는 Figma 예시 값(49:919)이고, 시각은 Asia/Seoul 기준 값을 UTC로 옮겼다(10:00 → 01:00Z).
 * Figma의 "수정 검수 중"(진열 중 수정 요청, BR-018로 제외)은 같은 상품이 진열 중으로만 남는다.
 */

/** GET /product-drafts items. 서버가 최근 수정 순으로 준다고 보고 같은 순서로 둔다. */
export const MOCK_PRODUCT_DRAFTS: readonly ProductDraftListItem[] = [
  {
    id: 'a1000000-0000-4000-8000-000000000001',
    entryPath: 'direct',
    status: 'pending',
    name: '매콤 닭가슴살 컵밥',
    price: 3900,
    productId: null,
    updatedAt: '2026-10-27T01:00:00Z',
  },
  {
    id: 'a1000000-0000-4000-8000-000000000002',
    entryPath: 'analysis',
    status: 'rejected',
    name: '저당 초코 그래놀라바',
    price: 2500,
    productId: null,
    updatedAt: '2026-10-26T05:00:00Z',
  },
  {
    id: 'a1000000-0000-4000-8000-000000000003',
    entryPath: 'direct',
    status: 'approved',
    name: '버터풍미 오징어채',
    price: 4900,
    productId: 'b2000000-0000-4000-8000-000000000003',
    updatedAt: '2026-10-24T01:00:00Z',
  },
  {
    id: 'a1000000-0000-4000-8000-000000000004',
    entryPath: 'analysis',
    status: 'approved',
    name: '마라 두부면 볶음',
    price: 4500,
    productId: 'b2000000-0000-4000-8000-000000000004',
    updatedAt: '2026-10-25T01:00:00Z',
  },
  {
    id: 'a1000000-0000-4000-8000-000000000005',
    entryPath: 'direct',
    status: 'draft',
    name: '흑임자 두유 라떼',
    price: 1800,
    productId: null,
    updatedAt: '2026-10-23T01:00:00Z',
  },
  {
    id: 'a1000000-0000-4000-8000-000000000006',
    entryPath: 'direct',
    status: 'approved',
    name: '바삭 김부각',
    price: 3200,
    productId: 'b2000000-0000-4000-8000-000000000006',
    updatedAt: '2026-10-20T01:00:00Z',
  },
];

/** GET /company/products items(ADR-040 1절). 승인된 등록 건에서 만들어진 상품이다. */
export const MOCK_COMPANY_PRODUCT_LIST: readonly CompanyProductListItem[] = [
  {
    id: 'b2000000-0000-4000-8000-000000000003',
    name: '버터풍미 오징어채',
    price: 4900,
    status: 'listed',
    listedAt: '2026-10-24T01:00:00Z',
    hiddenAt: null,
    categoryPath: '가공식품 > 과자/떡/베이커리 > 스낵',
    mainImageUrl: null,
    productDraftId: 'a1000000-0000-4000-8000-000000000003',
  },
  {
    id: 'b2000000-0000-4000-8000-000000000004',
    name: '마라 두부면 볶음',
    price: 4500,
    status: 'listed',
    listedAt: '2026-10-25T01:00:00Z',
    hiddenAt: null,
    categoryPath: '가공식품 > 라면/면류 > 냉동면',
    mainImageUrl: null,
    productDraftId: 'a1000000-0000-4000-8000-000000000004',
  },
  {
    id: 'b2000000-0000-4000-8000-000000000006',
    name: '바삭 김부각',
    price: 3200,
    status: 'hidden',
    listedAt: '2026-10-20T01:00:00Z',
    hiddenAt: '2026-11-02T03:00:00Z',
    categoryPath: '가공식품 > 과자/떡/베이커리 > 스낵',
    mainImageUrl: null,
    productDraftId: 'a1000000-0000-4000-8000-000000000006',
  },
];

/** 등록 건별 최신 심사(GET /product-drafts/{id} reviews[0]). 요청 전 건은 심사가 없다. */
export const MOCK_LATEST_REVIEWS: Readonly<Record<string, ProductDraftReview>> = {
  'a1000000-0000-4000-8000-000000000001': {
    id: 'c3000000-0000-4000-8000-000000000001',
    status: 'pending',
    reason: null,
    submittedAt: '2026-10-27T01:00:00Z',
    reviewedAt: null,
  },
  'a1000000-0000-4000-8000-000000000002': {
    id: 'c3000000-0000-4000-8000-000000000002',
    status: 'rejected',
    reason: '소개문에 실제 상표명이 포함돼 있어요.',
    submittedAt: '2026-10-26T01:00:00Z',
    reviewedAt: '2026-10-26T05:00:00Z',
  },
  'a1000000-0000-4000-8000-000000000003': {
    id: 'c3000000-0000-4000-8000-000000000003',
    status: 'approved',
    reason: null,
    submittedAt: '2026-10-24T01:00:00Z',
    reviewedAt: '2026-10-24T02:00:00Z',
  },
  'a1000000-0000-4000-8000-000000000004': {
    id: 'c3000000-0000-4000-8000-000000000004',
    status: 'approved',
    reason: null,
    submittedAt: '2026-10-25T01:00:00Z',
    reviewedAt: '2026-10-25T02:00:00Z',
  },
  'a1000000-0000-4000-8000-000000000006': {
    id: 'c3000000-0000-4000-8000-000000000006',
    status: 'approved',
    reason: null,
    submittedAt: '2026-10-20T01:00:00Z',
    reviewedAt: '2026-10-20T02:00:00Z',
  },
};

export const MOCK_COMPANY_PRODUCT_ROWS = joinCompanyProductRows({
  drafts: MOCK_PRODUCT_DRAFTS,
  products: MOCK_COMPANY_PRODUCT_LIST,
  latestReviews: MOCK_LATEST_REVIEWS,
});

/** 반려된 등록 건의 id. 재요청 화면(SCR-022) 목 상세가 이 건이다. */
export const MOCK_REJECTED_DRAFT_ID = 'a1000000-0000-4000-8000-000000000002';

/** GET /product-drafts/{id} latestRevision. Figma SCR-022(50:935)의 입력 값이다. 분류 102는 쿠키(MOCK_CATEGORIES)다. */
export const MOCK_REJECTED_DRAFT_REVISION: ProductDraftRevision = {
  id: 'd4000000-0000-4000-8000-000000000002',
  revisionNo: 2,
  name: '저당 초코 그래놀라바',
  categoryId: 102,
  price: 2500,
  totalAmount: 40,
  amountUnit: 'g',
  unitLabel: '40g · 1개',
  keyFeatures: '당 줄임 / 초코 / 바삭한 식감',
  keywords: ['그래놀라', '저당'],
  description: '당을 줄인 초코 그래놀라바.\n바삭하게 즐기는 간편 간식입니다.',
  mainProductImageId: '6f1c2a10-0000-4000-8000-000000000002',
  createdAt: '2026-10-26T00:50:00Z',
};

/** GET /product-drafts/{id} 200. 반려된 등록 건이다. */
export const MOCK_REJECTED_DRAFT_DETAIL: ProductDraftDetail = {
  id: MOCK_REJECTED_DRAFT_ID,
  entryPath: 'analysis',
  status: 'rejected',
  productId: null,
  latestRevision: MOCK_REJECTED_DRAFT_REVISION,
  reviews: [MOCK_LATEST_REVIEWS[MOCK_REJECTED_DRAFT_ID]],
  updatedAt: '2026-10-26T05:00:00Z',
};
