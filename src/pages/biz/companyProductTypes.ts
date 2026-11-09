import type { LoadError } from '../../components/shop/LoadErrorNotice';

/*
 * 기업 상품·진열 요청 관리(SCR-016)와 반려 상품 재요청(SCR-022, ROC-47)이 쓰는 서버 응답 모양.
 * 서버 응답(api/productDrafts.ts·api/companyProducts.ts)을 이 모양으로 읽는다. 화면 미리보기·테스트는 목 데이터(companyProductMocks.ts)로 채운다.
 */

/**
 * 등록 건 상태(backend ADR product-review-reject-resubmit·listed-product-edit-lock).
 * draft 요청 전 · pending 승인 대기 · rejected 반려 · approved 승인(= 상품이 만들어져 진열 중이거나 내려간 상태).
 */
export type ProductDraftStatus = 'draft' | 'pending' | 'rejected' | 'approved';

/** 진열 상품 상태(ADR-040 1절). 내린 상품을 다시 진열하는 경로는 없다(backend ADR product-hide). */
export type CompanyProductStatus = 'listed' | 'hidden';

/** GET /product-drafts 200 · items[]. name·price는 최신 수정본 값이고 수정본이 없으면 null이다. 분류·요청일은 목록 응답에 없다. */
export interface ProductDraftListItem {
  id: string;
  entryPath: 'analysis' | 'direct';
  status: ProductDraftStatus;
  name: string | null;
  price: number | null;
  /** 승인된 등록 건만 상품 id가 있다. */
  productId: string | null;
  /** ISO 8601 UTC */
  updatedAt: string;
}

/** GET /product-drafts/{id} 200 · reviews[]. 반려 사유는 최신 심사(reviews[0])의 reason이다. */
export interface ProductDraftReview {
  id: string;
  status: 'pending' | 'approved' | 'rejected';
  /** 반려일 때만 있다. */
  reason: string | null;
  /** ISO 8601 UTC */
  submittedAt: string;
  /** 처리 전(pending)이면 null이다. */
  reviewedAt: string | null;
}

/**
 * GET /company/products 200 · items[](공통 ADR-040 1절·ADR-047, backend ROC-194 CompanyProductListItem 아홉 필드).
 * 진열 상품(승인된 등록 건에서 만들어진 상품)만 있다. 등록 건과는 productDraftId로 잇는다.
 * 수요 검증 대시보드·AI 인사이트 탭(ROC-54)도 이 모양을 그대로 쓴다(pages/dashboard/dashboardTypes.ts CompanyProduct).
 */
export interface CompanyProductListItem {
  id: string;
  name: string;
  price: number;
  status: CompanyProductStatus;
  /** 처음 진열된 시각(반응 수집 시작일). 내려도 바뀌지 않는다. ISO 8601 UTC */
  listedAt: string;
  /** 내린 시각. 진열 중이면 null이다. ISO 8601 UTC */
  hiddenAt: string | null;
  /** "가공식품 > 라면/면류 > 비빔면" */
  categoryPath: string | null;
  mainImageUrl: string | null;
  /** backend가 등록 건을 left join으로 잇기 때문에, 등록 건과 이어지지 않은 상품이면 null이다(내리기 응답과 같다). */
  productDraftId: string | null;
}

/**
 * 목록 한 줄. 등록 건 목록·반려 사유·진열 상품 목록을 등록 건 id로 이어 만든다(companyProductRows.ts).
 * 요청 상태(status)와 진열 상태(display)를 따로 둔다(Figma 결정 D5).
 */
export interface CompanyProductRow {
  /** 등록 건 id. 줄의 키이고 재요청 주소(SCR-022)에 쓴다. */
  draftId: string;
  name: string;
  /** 원 단위 정수. 수정본이 없으면 null이다. */
  price: number | null;
  /** "가공식품 > 과자/떡/베이커리 > 스낵". 목록 응답에 없으면 null이다(ADR-040 categoryPath 회신 전에는 진열 상품만 있다). */
  categoryPath: string | null;
  status: ProductDraftStatus;
  /** 요청일(가장 최근 심사의 submittedAt). 요청 전이면 null이다. ISO 8601 UTC */
  requestedAt: string | null;
  /** 반려 사유. 반려일 때만 있다. */
  rejectionReason: string | null;
  /** 승인된 등록 건의 상품 id. 내리기(PATCH /company/products/{id})에 쓴다. */
  productId: string | null;
  /** 진열 상태. 승인되지 않았으면 null이다(진열 전). 승인됐는데 진열 상품 목록에 없으면 알 수 없어 null이다. */
  display: CompanyProductStatus | null;
  listedAt: string | null;
  hiddenAt: string | null;
}

/** 상태별 건수 카드(Figma KPI Card 30:78). 기업용 건수 API가 없어 끝까지 받은 목록에서 센다(companyProductRows.ts countCompanyProducts). */
export interface CompanyProductCounts {
  pending: number;
  listed: number;
  rejected: number;
  draft: number;
}

/** 진열 중단(내리기) 결과. 실패는 서버 오류 안내를 그대로 보인다(productSubmitErrors.ts처럼 코드별로 나눈 문구를 넘긴다). */
export type HideProductOutcome = { status: 'hidden' } | { status: 'failed'; error: LoadError };

/** GET /product-drafts/{id} 200 · latestRevision. 이미지는 id만 있고 주소는 없다(심사 상세의 대표 이미지 url과 달리). */
export interface ProductDraftRevision {
  id: string;
  revisionNo: number;
  name: string;
  /** 소분류(depth 3) id */
  categoryId: number;
  price: number;
  /** JSON 숫자. 끝의 0은 없다(600.00 → 600). 단위가 생기기 전에 저장한 수정본은 null이다. */
  totalAmount: number | null;
  amountUnit: 'g' | 'ml' | null;
  unitLabel: string;
  keyFeatures: string;
  keywords: string[];
  description: string;
  mainProductImageId: string;
  /** ISO 8601 UTC */
  createdAt: string;
}

/** GET /product-drafts/{id} 200. 반려 상품 재요청(SCR-022)이 이전 입력을 채우고 반려 사유를 보이는 데 쓴다. */
export interface ProductDraftDetail {
  id: string;
  entryPath: 'analysis' | 'direct';
  status: ProductDraftStatus;
  productId: string | null;
  latestRevision: ProductDraftRevision | null;
  /** 최신 심사가 먼저(reviews[0]). */
  reviews: ProductDraftReview[];
  /** ISO 8601 UTC */
  updatedAt: string;
}
