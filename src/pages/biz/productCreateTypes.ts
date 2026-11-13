import type { LoadError } from '../../components/shop/LoadErrorNotice';

/*
 * 상품 생성 도우미(SCR-017~021) 화면이 쓰는 서버 응답 모양.
 * 백엔드의 GET /categories, GET /categories/{categoryId}/price-stats 응답을 그대로 옮겼다
 * (backend ADR 2026-11-03-category-list-api·category-price-stats·product-total-amount).
 */

/** 전체 중량·가격 통계의 단위. 세부 카테고리마다 하나다(아이스크림만 ml, 나머지 g). */
export type AmountUnit = 'g' | 'ml';

/** 분류 깊이. 1 대분류 · 2 중분류 · 3 소분류(세부 카테고리). */
export type CategoryDepth = 1 | 2 | 3;

/** GET /categories 항목. 카테고리 ID만 정수다(api-convention). */
export interface CategoryItem {
  id: number;
  /** 대분류는 null. */
  parentCategoryId: number | null;
  depth: CategoryDepth;
  name: string;
  /** false면 "준비 중"으로 보여 주고 고를 수 없다. */
  isOpen: boolean;
  sortOrder: number;
  /** 아직 값이 없는 행이 있어 null일 수 있다(backend ADR 2026-11-03-category-list-api). */
  naverCategoryCode: string | null;
  /** 전체 중량 입력칸의 단위. 수정본 저장 때 서버가 카테고리 값을 복사하므로 요청에는 넣지 않는다. */
  amountUnit: AmountUnit;
}

/** GET /categories 200. 평평한 목록이다. */
export interface CategoriesResponse {
  items: CategoryItem[];
}

interface PriceStatsBase {
  categoryId: number;
  sampleCount: number;
  methodVersion: string;
  /** 지금 결과를 처음 계산해 저장한 시각(기준 시점). 조회한 시각이 아니다. ISO 8601 UTC */
  computedAt: string;
  /** 가격 세 개의 기준 단위. 100g(ml)당 가격이다. */
  amountUnit: AmountUnit;
}

/**
 * GET /categories/{id}/price-stats 200 · status "ok". 대표값은 중앙값, 범위는 25% 값(P25)~75% 값(P75)이다
 * (공통 ADR-035). 세 값은 100g(ml)당 원 단위 정수다(공통 ADR-041). 평균·최저~최고가는 쓰지 않는다.
 */
export interface PriceStatsOk extends PriceStatsBase {
  status: 'ok';
  medianPrice: number;
  p25Price: number;
  p75Price: number;
}

/** GET /categories/{id}/price-stats 200 · status "insufficient"(표본 부족). 가격 값은 모두 null이고 sampleCount는 0일 수 있다. */
export interface PriceStatsInsufficient extends PriceStatsBase {
  status: 'insufficient';
  medianPrice: null;
  p25Price: null;
  p75Price: null;
}

export type PriceStatsResponse = PriceStatsOk | PriceStatsInsufficient;

/**
 * 테스트 가격 아래 가격 참고 영역의 상태.
 * - idle: 소분류를 아직 고르지 않음
 * - not-found: 통계 없음. 백엔드는 더 이상 PRICE_STATS_NOT_FOUND를 내지 않지만(표본이 없으면 insufficient),
 *   응답 표에 남은 코드와 운영자 화면 목(통계 응답이 없는 소분류)을 위해 상태는 둔다.
 * - error: 그 밖의 조회 실패(400 NOT_LEAF_CATEGORY·INVALID_INPUT, 404 NOT_FOUND, 연결 실패)
 * 참고 가격은 테스트 가격으로 자동으로 채우지 않는다(BR-015·ADR-014).
 */
export type PriceReferenceState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ok'; stats: PriceStatsOk }
  | { status: 'insufficient'; sampleCount: number }
  | { status: 'not-found' }
  | { status: 'error'; error: LoadError };

/**
 * 수정본 저장 요청(POST /product-drafts/{id}/revisions) 본문이자 최종 미리보기로 넘기는 입력.
 * 값 규칙(데이터 스키마·backend ADR product-draft-api·product-total-amount):
 * 문자열은 앞뒤 공백 제거, price는 원 단위 정수, totalAmount는 JSON 숫자, keywords는 빈 값을 버린 최대 10개.
 * 서버가 카테고리에서 복사하는 amountUnit과 더 이상 받지 않는 companyDescription은 넣지 않는다.
 */
export interface ProductDraftInput {
  name: string;
  /** 소분류(depth 3) id */
  categoryId: number;
  price: number;
  /** 전체 중량. 묶음이면 합계(120g×5 → 600). 0보다 크고 소수 둘째 자리까지, 99999999.99 이하. 단위는 서버가 카테고리 amountUnit을 복사한다. */
  totalAmount: number;
  keywords: string[];
  unitLabel: string;
  keyFeatures: string;
  description: string;
  /** 대표 이미지 id(POST /product-images 응답 id). 수정본의 mainProductImageId로 쓴다(backend ADR product-image-upload). */
  mainProductImageId: string;
}

/** 입력 칸 이름. 오류·금지어 표시에 쓴다. */
export type ProductCreateFieldName =
  | 'name'
  | 'midCategoryId'
  | 'price'
  | 'subCategoryId'
  | 'keywords'
  | 'unitLabel'
  | 'totalAmount'
  | 'keyFeatures'
  | 'description';

/**
 * 금지어 검사 결과를 칸별로 모은 화면 모양. 칸마다 감지한 단어 목록이다.
 * 서버 응답(productCheck.hits)은 toForbiddenHits(productCreateForm.ts)가 이 모양으로 바꾼다.
 */
export interface ForbiddenHit {
  field: ProductCreateFieldName;
  words: string[];
}

/**
 * POST /api/v1/product-images 201 응답(backend ADR 2026-10-29-product-image-upload, 확정).
 * id는 수정본 저장의 mainProductImageId다.
 */
export interface ProductImageResponse {
  id: string;
  imageType: 'upload';
  mimeType: string;
  byteSize: number;
  url: string;
  /** ISO 8601 UTC */
  createdAt: string;
}

/**
 * AI로 만들어 적용한 대표 이미지(ROC-306). GET /ai-jobs/{jobId} 완료 결과의 image에서 온다.
 * 업로드 응답(ProductImageResponse)과 모양이 달라 따로 둔다: 크기·생성 시각이 응답에 없다.
 */
export interface GeneratedProductImage {
  id: string;
  imageType: 'generated';
  mimeType: string;
  url: string;
}

/** 대표 이미지로 쓰는 이미지. 올린 사진(POST /product-images 응답)이거나 적용한 생성 이미지다. 수정본의 mainProductImageId는 id다. */
export type ProductMainImage = ProductImageResponse | GeneratedProductImage;

/** 고른 파일. 로컬 미리보기 주소(URL.createObjectURL)는 바꾸거나 지울 때 해제한다(useProductImageUpload). */
export interface SelectedProductImage {
  name: string;
  byteSize: number;
  /** 브라우저 로컬 미리보기 주소. 없으면 업로드 응답 url을 쓴다. */
  previewUrl?: string;
  /** 다시 시도할 때 다시 보낼 원본 파일. 상태 미리보기에는 없다. */
  file?: File;
  /** AI로 만들어 적용한 이미지(파일 줄에 크기 대신 "AI로 만든 이미지"를 보인다). */
  isGenerated?: boolean;
}

/**
 * 대표 이미지 상태. 서버에 올라간(uploaded) 이미지만 유효한 대표 이미지다.
 * 형식·크기 위반은 파일을 적용하지 않으므로 이 상태가 아니라 화면이 따로 표시한다.
 */
export type ProductImageState =
  | { status: 'empty' }
  | { status: 'uploading'; selected: SelectedProductImage }
  | { status: 'uploaded'; selected: SelectedProductImage; image: ProductMainImage }
  | { status: 'failed'; selected: SelectedProductImage; error: LoadError };
