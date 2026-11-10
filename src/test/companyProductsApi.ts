import {
  MOCK_COMPANY_PRODUCT_LIST,
  MOCK_LATEST_REVIEWS,
  MOCK_PRODUCT_DRAFTS,
  MOCK_REJECTED_DRAFT_DETAIL,
  MOCK_REJECTED_DRAFT_ID,
} from '../pages/biz/companyProductMocks';
import type {
  CompanyProductListItem,
  ProductDraftDetail,
  ProductDraftListItem,
  ProductDraftReview,
} from '../pages/biz/companyProductTypes';
import { MOCK_CATEGORIES, MOCK_PRICE_STATS } from '../pages/biz/productCreateMocks';
import { errorBody, mockApi, type MockApiCall, type MockApiReply } from './mockApi';

/*
 * 기업 상품 관리(SCR-016)·반려 상품 재요청(SCR-022) 화면 테스트용 가짜 백엔드(ROC-48).
 * 실제 API 모듈이 axios 어댑터까지 그대로 돌고, 서버 쪽만 이 가짜가 정한다.
 * 상태를 갖는다: 내리기·수정본 저장·진열 요청이 목록·상세에 그대로 반영된다.
 * 진열 요청은 실제 서버처럼 반려된 수정본 그대로면 409 CONFLICT, 이미 승인 대기면 409 REVIEW_ALREADY_PENDING이다.
 */

const DRAFT_URL = /^\/product-drafts\/([^/?]+)(\/revisions|\/submit)?$/;
const PRODUCT_URL = /^\/company\/products\/([^/?]+)$/;
const PRICE_STATS_URL = /^\/categories\/(\d+)\/price-stats$/;

export interface CompanyProductsApiOptions {
  /** 이 요청은 이 응답으로 대신한다(처음 한 번이 아니라 항상). 정하지 않은 요청은 가짜 서버가 처리한다. */
  override?: (call: MockApiCall) => MockApiReply | undefined;
  /** 주어진 등록 건·자사 상품으로 시작한다. 기본은 목 데이터 전부다. */
  drafts?: readonly ProductDraftListItem[];
  products?: readonly CompanyProductListItem[];
}

export function serveCompanyProductsApi({
  override,
  drafts: initialDrafts = MOCK_PRODUCT_DRAFTS,
  products: initialProducts = MOCK_COMPANY_PRODUCT_LIST,
}: CompanyProductsApiOptions = {}) {
  let drafts = [...initialDrafts];
  let products = [...initialProducts];
  const reviews: Record<string, ProductDraftReview[]> = {};
  for (const [draftId, review] of Object.entries(MOCK_LATEST_REVIEWS)) reviews[draftId] = [review];
  /** 수정본을 새로 저장한 등록 건. 진열 요청이 접수되면 지운다. */
  const revisedSinceReject = new Set<string>();
  const sentSubmitKeys: Array<string | null> = [];
  const savedRevisions: Array<{ draftId: string; body: unknown }> = [];

  function detailOf(draftId: string): ProductDraftDetail | null {
    const draft = drafts.find((item) => item.id === draftId);
    if (!draft) return null;
    return {
      id: draft.id,
      entryPath: draft.entryPath,
      status: draft.status,
      productId: draft.productId,
      latestRevision:
        draftId === MOCK_REJECTED_DRAFT_ID ? MOCK_REJECTED_DRAFT_DETAIL.latestRevision : null,
      reviews: reviews[draftId] ?? [],
      updatedAt: draft.updatedAt,
    };
  }

  function handle(call: MockApiCall): MockApiReply {
    const path = call.url.split('?')[0];
    if (call.method === 'GET' && path === '/product-drafts') {
      return { status: 200, data: { items: drafts, nextCursor: null } };
    }
    if (call.method === 'GET' && path === '/company/products') {
      return { status: 200, data: { items: products, nextCursor: null } };
    }
    if (call.method === 'GET' && path === '/categories') {
      return { status: 200, data: MOCK_CATEGORIES };
    }
    const priceStats = PRICE_STATS_URL.exec(path);
    if (call.method === 'GET' && priceStats) {
      const stats = MOCK_PRICE_STATS[Number(priceStats[1])];
      return stats
        ? { status: 200, data: stats }
        : { status: 404, data: errorBody('NOT_FOUND', '카테고리를 찾을 수 없습니다.') };
    }
    const product = PRODUCT_URL.exec(path);
    if (call.method === 'PATCH' && product) {
      const target = products.find((item) => item.id === product[1]);
      if (!target) {
        return { status: 404, data: errorBody('PRODUCT_NOT_FOUND', '상품을 찾을 수 없습니다.') };
      }
      const hidden: CompanyProductListItem = {
        ...target,
        status: 'hidden',
        hiddenAt: target.hiddenAt ?? '2026-11-09T01:00:00Z',
      };
      products = products.map((item) => (item.id === target.id ? hidden : item));
      return { status: 200, data: hidden };
    }
    const draft = DRAFT_URL.exec(path);
    if (!draft) return { status: 404, data: errorBody('NOT_FOUND', '없는 경로입니다.') };
    const draftId = decodeURIComponent(draft[1]);
    const detail = detailOf(draftId);
    if (!detail) {
      return { status: 404, data: errorBody('DRAFT_NOT_FOUND', '등록 건을 찾을 수 없습니다.') };
    }
    if (call.method === 'GET') return { status: 200, data: detail };
    if (draft[2] === '/revisions') {
      savedRevisions.push({ draftId, body: call.body });
      revisedSinceReject.add(draftId);
      return {
        status: 201,
        data: {
          id: 'd4000000-0000-4000-8000-0000000000ff',
          revisionNo: 3,
          productCheck: { result: 'pass', hits: [], checkedAt: '2026-11-09T01:00:00Z' },
          createdAt: '2026-11-09T01:00:00Z',
        },
      };
    }
    sentSubmitKeys.push(call.headers.get('Idempotency-Key') as string | null);
    if (detail.status === 'approved') {
      return { status: 409, data: errorBody('PRODUCT_LISTED', '이미 진열된 상품입니다.') };
    }
    if (detail.status === 'pending') {
      return {
        status: 409,
        data: errorBody('REVIEW_ALREADY_PENDING', '이미 심사 대기 중인 진열 요청이 있습니다.'),
      };
    }
    if (detail.status === 'rejected' && !revisedSinceReject.has(draftId)) {
      return {
        status: 409,
        data: errorBody('CONFLICT', '반려된 내용 그대로는 다시 요청할 수 없습니다.'),
      };
    }
    revisedSinceReject.delete(draftId);
    const review: ProductDraftReview = {
      id: 'c3000000-0000-4000-8000-0000000000ff',
      status: 'pending',
      reason: null,
      submittedAt: '2026-11-09T02:00:00Z',
      reviewedAt: null,
    };
    reviews[draftId] = [review, ...(reviews[draftId] ?? [])];
    drafts = drafts.map((item) =>
      item.id === draftId ? { ...item, status: 'pending', updatedAt: review.submittedAt } : item,
    );
    return {
      status: 201,
      data: {
        productReviewId: review.id,
        productDraftId: draftId,
        status: 'pending',
        message: '운영자 승인 후 장보기에 진열됩니다.',
      },
    };
  }

  const server = mockApi((call) => override?.(call) ?? handle(call));
  return {
    ...server,
    /** 서버가 받은 진열 요청의 Idempotency-Key. */
    sentSubmitKeys,
    /** 서버가 받은 수정본 저장 요청. */
    savedRevisions,
  };
}
