import type { LoadError } from '../../components/shop/LoadErrorNotice';

/*
 * 상품 생성 도우미(SCR-017~021) 화면이 쓰는 서버 응답 모양.
 * 백엔드 API 명세서(초안)의 GET /categories, GET /categories/{categoryId}/price-stats 응답을 그대로 옮겼다.
 * ROC-43은 목데이터로 그리고, 실제 조회(ROC-44)는 같은 타입을 그대로 받는다.
 */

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
  naverCategoryCode: string;
}

/** GET /categories 200. 평평한 목록이다. */
export interface CategoriesResponse {
  items: CategoryItem[];
}

interface PriceStatsBase {
  categoryId: number;
  sampleCount: number;
  methodVersion: string;
  /** ISO 8601 UTC */
  computedAt: string;
}

/** GET /categories/{id}/price-stats 200 · status "ok" */
export interface PriceStatsOk extends PriceStatsBase {
  status: 'ok';
  avgPrice: number;
  refLowPrice: number;
  refHighPrice: number;
}

/** GET /categories/{id}/price-stats 200 · status "insufficient"(표본 부족). 가격 값은 모두 null이다. */
export interface PriceStatsInsufficient extends PriceStatsBase {
  status: 'insufficient';
  avgPrice: null;
  refLowPrice: null;
  refHighPrice: null;
}

export type PriceStatsResponse = PriceStatsOk | PriceStatsInsufficient;

/**
 * 테스트 가격 아래 가격 참고 영역의 상태.
 * - idle: 소분류를 아직 고르지 않음
 * - not-found: 404 PRICE_STATS_NOT_FOUND(통계 없음)
 * - error: 그 밖의 조회 실패(400 NOT_LEAF_CATEGORY 포함)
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
 * 최종 미리보기로 넘기는 입력. 값 규칙(데이터 스키마·backend ADR product-draft-api):
 * 문자열은 앞뒤 공백 제거, price는 원 단위 정수, keywords는 빈 값을 버린 최대 10개.
 * keyFeatures는 API 명세에 아직 없고 데이터 스키마에 추가 예정이다(공통 ADR 작성 중).
 * 서버로 보내는 요청(POST /product-drafts)의 필드 이름은 ROC-44에서 명세와 맞춘다.
 */
export interface ProductDraftInput {
  name: string;
  /** 소분류(depth 3) id */
  categoryId: number;
  price: number;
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
  | 'keyFeatures'
  | 'description';

/**
 * 금지어 검사 결과(서버 hits 기반, 연동은 ROC-44). 칸마다 감지한 단어 목록.
 * 서버 응답 모양이 정해지면 ROC-44에서 이 모양으로 바꿔 넘긴다.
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

/** 고른 파일. 로컬 미리보기 주소(URL.createObjectURL)는 바꾸거나 지울 때 해제한다(useProductImageUpload). */
export interface SelectedProductImage {
  name: string;
  byteSize: number;
  /** 브라우저 로컬 미리보기 주소. 없으면 업로드 응답 url을 쓴다. */
  previewUrl?: string;
  /** 다시 시도할 때 다시 보낼 원본 파일. 상태 미리보기에는 없다. */
  file?: File;
}

/**
 * 대표 이미지 상태. 서버에 올라간(uploaded) 이미지만 유효한 대표 이미지다.
 * 형식·크기 위반은 파일을 적용하지 않으므로 이 상태가 아니라 화면이 따로 표시한다.
 */
export type ProductImageState =
  | { status: 'empty' }
  | { status: 'uploading'; selected: SelectedProductImage }
  | { status: 'uploaded'; selected: SelectedProductImage; image: ProductImageResponse }
  | { status: 'failed'; selected: SelectedProductImage; error: LoadError };

/** 문구 검사에서 걸린 표현(backend ContentHit). field는 name·description 등, 키워드는 keywords[0]처럼 위치가 붙는다. */
export interface ProductCheckHit {
  text: string;
  field: string;
}

/**
 * 최신 수정본 문구 검사(backend productCheck { result, hits }). 걸린 표현이 없으면 pass.
 * ROC-174는 목 상태로 보이고, 실제 결과는 수정본 저장(ROC-46)·진열 요청(ROC-49) 연동에서 받는다.
 */
export interface ProductCheckResult {
  result: 'pass' | 'fail';
  hits: ProductCheckHit[];
}
