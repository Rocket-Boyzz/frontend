import {
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { Link } from 'react-router';
import { LoadErrorNotice, type LoadError } from '../../components/shop/LoadErrorNotice';
import {
  Button,
  buttonClassName,
  ConfirmModal,
  Notice,
  SelectField,
  TextareaField,
  TextField,
} from '../../components/ui';
import { cx } from '../../components/ui/classNames';
import type { ContentHit, ProductCheck } from '../../api/productCheck';
import { formatPrice } from '../../components/shop/formatPrice';
import { ROUTES } from '../../routes/paths';
import { formatReviewDay } from '../admin/reviewFormat';
import { productDraftSavedText } from './ideaAnalysisText';
import { CreateFlowHeader } from './CreateFlowHeader';
import { type CreateRoute, DIRECT_ROUTE_STEPS, IDEA_ROUTE_STEPS } from './createFlow';
import { PriceReference } from './PriceReference';
import { ProductFinalReview } from './ProductFinalReview';
import { ProductSubmitComplete } from './ProductSubmitComplete';
import { ProductDraftPreview } from './ProductDraftPreview';
import { IntroDraftPanel } from './IntroDraftPanel';
import { buildIntroDraftRequest } from './introDraftForm';
import {
  descriptionPlaceholder,
  INTRO_DRAFT_BUTTON_LABEL,
  INTRO_DRAFT_FAILED_NOTICE,
  INTRO_DRAFT_REPLACE_CANCEL,
  INTRO_DRAFT_REPLACE_CONFIRM,
  INTRO_DRAFT_REPLACE_DESCRIPTION,
  INTRO_DRAFT_REPLACE_TITLE,
  INTRO_DRAFT_RUNNING_BUTTON_LABEL,
  INTRO_DRAFT_RUNNING_NOTICE,
  introDraftFailedCheckText,
  introDraftFailedDetail,
  introDraftPassedText,
  introDraftUnknownNumbersText,
} from './introDraftText';
import type { IntroDraftResult } from './introDraftTypes';
import { type IntroDraftApi, useIntroDraft } from './useIntroDraft';
import { ImageGenerationControls } from './ImageGenerationControls';
import { buildImageGenerationRequest, imageInputSignature } from './imageGenerationForm';
import type { GeneratedImage } from './imageGenerationTypes';
import {
  type ImageGenerationApi,
  type ImageGenerationState,
  useImageGeneration,
} from './useImageGeneration';
import { ProductImageField, type ProductImageFieldHandle } from './ProductImageField';
import {
  IMAGE_MISSING_MESSAGE,
  IMAGE_UPLOADING_MESSAGE,
  type ImageSelectionError,
  validateImageFile,
} from './productImageRules';
import { priceStatsSummary } from './priceReferenceText';
import {
  buildErrorSummary,
  DESCRIPTION_MAX_LENGTH,
  DESCRIPTION_TOO_LONG_MESSAGE,
  descriptionLength,
  EMPTY_PRODUCT_CREATE_VALUES,
  type ImageIssue,
  parseKeywords,
  parsePrice,
  forbiddenWordMessage,
  isProductCreateEmpty,
  PRODUCT_CREATE_FIELD_ORDER,
  type ProductCreateErrors,
  type ProductCreateValues,
  toForbiddenHits,
  toProductDraftInput,
  validateProductCreate,
} from './productCreateForm';
import { type SaveFailure, toSaveFailure } from './productDraftErrors';
import { type SubmitFailure, toSubmitFailure } from './productSubmitErrors';
import type {
  CategoryItem,
  ForbiddenHit,
  PriceReferenceState,
  ProductCreateFieldName,
  ProductDraftInput,
  ProductImageState,
} from './productCreateTypes';

/** 같은 주소(/biz/create) 안의 단계별 화면 ID. */
const SCREEN_ID: Record<'edit' | 'final' | 'complete', string> = {
  edit: 'SCR-019',
  final: 'SCR-020',
  complete: 'SCR-021',
};
/** 반려 상품 재요청(SCR-022)이면 같은 화면 안의 단계와 관계없이 이 화면이다. */
const RESUBMIT_SCREEN_ID = 'SCR-022';
/** 재요청 안내(Figma 50:941). 데스크톱만 보인다. */
const RESUBMIT_DESCRIPTION =
  '상품 생성 도우미의 작성 화면을 그대로 써서 고칩니다. 이전 반려 사유는 운영자 재검토 때 함께 전달돼요.';
const RESUBMIT_FORM_TITLE = '수정할 내용을 고쳐 주세요';
/** 반려 사유 뒤에 붙는 안내(Figma 50:954). */
const RESUBMIT_REJECTION_GUIDE =
  '고친 뒤 ‘수정하고 재요청’을 누르면 다시 검사 후 운영자 승인 대기로 바뀌어요.';
const REJECTION_WITHOUT_REASON = '사유가 적혀 있지 않아요.';
/** 재요청 단계 표시는 1차부터 온 경로의 마지막 단계다(Figma 195:3732 "3/3 · 2차 · 상품 페이지 생성"). */
const RESUBMIT_STEP_INDEX = 2;

/** 대분류는 하나로 고정이라 이름은 응답의 depth 1에서 가져온다(Figma 중분류 보조 설명). 응답이 없으면 이름 없이 안내한다. */
function topCategoryHint(topCategoryName: string | undefined): string {
  return topCategoryName
    ? `네이버 쇼핑 분류 · 대분류 ‘${topCategoryName}’ 고정`
    : '네이버 쇼핑 분류 · 대분류 고정';
}
const CATEGORY_LOAD_ERROR = '분류 목록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';
const SAVE_ERROR_MESSAGE = '상품 정보를 저장하지 못했어요. 잠시 후 다시 시도해 주세요.';
/** Figma에 없는 상태. 입력한 것이 없을 때 임시 저장을 누르면 저장하지 않고 알린다. */
const DRAFT_EMPTY_MESSAGE = '입력한 내용이 없어 임시 저장하지 않았어요.';
/**
 * 상세 설명이 500자를 넘어 임시 저장·최종 미리보기(재요청은 수정하고 재요청)가 막혔을 때 버튼 설명(화면 읽기 프로그램용, ADR-068).
 * Figma에 없는 상태라 보이는 문구는 칸 아래 오류·글자 수로 알리고, 이 문구는 보이지 않게 둔다.
 */
const DESCRIPTION_LIMIT_BLOCK_HINT = `상품 상세 설명이 ${DESCRIPTION_MAX_LENGTH}자를 넘었어요. ${DESCRIPTION_MAX_LENGTH}자 이내로 줄이면 임시 저장과 최종 미리보기를 할 수 있어요.`;
const DESCRIPTION_LIMIT_BLOCK_HINT_RESUBMIT = `상품 상세 설명이 ${DESCRIPTION_MAX_LENGTH}자를 넘었어요. ${DESCRIPTION_MAX_LENGTH}자 이내로 줄이면 수정하고 재요청할 수 있어요.`;
const DRAFT_SAVE_FAILED_MESSAGE =
  '임시 저장하지 못했어요. 브라우저 저장 공간을 확인한 뒤 다시 시도해 주세요.';
/** 전체 중량 도움말. 묶음이면 합계로 넣는다(backend ADR product-total-amount). */
const TOTAL_AMOUNT_HELP = '묶음이면 합계로 입력해요. 예: 120g×5 → 600';
/** 소분류를 고르기 전 전체 중량 단위 자리. 단위는 고른 소분류의 amountUnit으로 정해진다(g, 아이스크림만 ml). */
const TOTAL_AMOUNT_UNIT_UNSELECTED = 'g·ml';

/** 이 화면의 단계. edit = SCR-019 상품 정보 입력, final = SCR-020 최종 미리보기·기업 확인. */
export type ProductCreateStep = 'edit' | 'final' | 'complete';
/** 바로 만들기 경로의 단계 번호(193:3450). */
const DIRECT_STEP_INDEX: Record<ProductCreateStep, number> = { edit: 0, final: 1, complete: 2 };
/**
 * 1차부터 온 경로의 단계 번호. 상품 정보 입력·최종 미리보기는 '2차 · 상품 페이지 생성'이 현재(50:382),
 * 진열 요청 완료는 세 단계가 모두 끝난 상태(171:3386)다.
 */
const IDEA_STEP_INDEX: Record<ProductCreateStep, number> = { edit: 2, final: 2, complete: 3 };
/** 바로 만들기 안내(193:3440). 1차 결과를 불러왔으면 routeNotice로 바꾼다. */
const DIRECT_ROUTE_NOTICE =
  '1차 분석 없이 바로 작성합니다. 상품 정보와 테스트 가격을 직접 입력해 주세요.';

const EMPTY_IMAGE: ProductImageState = { status: 'empty' };
/** introDraftApi가 없을 때 쓰는 빈 구현. handleRequestIntroDraft가 요청 전에 돌아가 부르지 않는다. */
const NO_INTRO_DRAFT_API: IntroDraftApi = {
  submit: () => Promise.reject(new Error('introDraftApi가 없습니다.')),
  getJob: () => Promise.reject(new Error('introDraftApi가 없습니다.')),
};

/** imageGenerationApi가 없을 때 쓰는 빈 구현. 이 경우 생성 영역을 그리지 않아 부르지 않는다. */
const NO_IMAGE_GENERATION_API: ImageGenerationApi = {
  submit: () => Promise.reject(new Error('imageGenerationApi가 없습니다.')),
  getJob: () => Promise.reject(new Error('imageGenerationApi가 없습니다.')),
};

/**
 * forbiddenHits(SCR-019 금지어 목 상태)를 backend productCheck 모양으로 바꾼다. 걸린 단어가 없으면 통과.
 * start·end는 해당 칸 값에서 찾은 위치다(못 찾으면 0). 실제 결과는 수정본 저장 응답(productCheck)으로 받고, 이 목은 상태 미리보기에서만 쓴다.
 */
function mockProductCheck(
  forbiddenHits: readonly ForbiddenHit[],
  values: ProductCreateValues,
  checkedAt: string,
): ProductCheck {
  const hits: ContentHit[] = forbiddenHits.flatMap((hit) =>
    hit.words.map((word) => {
      const start = Math.max(0, values[hit.field].indexOf(word));
      return { text: word, field: hit.field, start, end: start + word.length };
    }),
  );
  return { result: hits.length > 0 ? 'fail' : 'pass', hits, checkedAt };
}

/**
 * 최종 미리보기에서 수정본을 저장한 결과(컨테이너가 돌려준다).
 * - saved: 저장됨(금지어가 있어도 저장은 성공). productCheck가 fail이면 SCR-019에 머물고 감지 단어를 보인다.
 * - failed: 저장하지 못함. 칸별 서버 문구와 화면 수준 오류를 보인다(productDraftErrors.ts).
 */
export type PreviewSaveOutcome =
  | { status: 'saved'; productCheck: ProductCheck | null }
  | { status: 'failed'; failure: SaveFailure };

/**
 * 진열 요청 결과(컨테이너가 돌려준다).
 * - submitted: 접수됨(201). 완료(SCR-021)로 넘어간다.
 * - failed: 접수되지 않음. SCR-020에 머물며 failure를 보인다(금지어 검사 미통과는 검사 상태로, 나머지는 오류 안내로, productSubmitErrors.ts).
 */
export type SubmitOutcome = { status: 'submitted' } | { status: 'failed'; failure: SubmitFailure };

/** 서버에 올라간 이미지만 유효하다. 없거나 실패면 missing, 올리는 중이면 uploading. */
function imageIssueOf(image: ProductImageState): ImageIssue | undefined {
  if (image.status === 'uploaded') return undefined;
  return image.status === 'uploading' ? 'uploading' : 'missing';
}

/** 미리보기에 쓸 이미지 주소. 업로드 중에도 고른 파일을 바로 보여 준다. 주소를 모르는 이전 이미지(재요청, url이 빈 문자열)는 없는 것으로 본다. */
function imagePreviewUrl(image: ProductImageState): string | undefined {
  if (image.status === 'uploading') return image.selected.previewUrl;
  if (image.status === 'uploaded') return image.selected.previewUrl || image.image.url || undefined;
  return undefined;
}

/**
 * 반려 상품 재요청(SCR-022, Figma 50:935·모바일 195:3732). 반려된 등록 건의 이전 입력(initialValues·image)을 이 작성 화면에서 고치고
 * "수정하고 재요청"으로 다시 요청한다. 진열 중인 상품의 수정 요청은 BR-018(진열 중 수정·재심사는 MVP 제외)로 만들지 않는다.
 * "수정하고 재요청"은 수정본 저장(onRequestPreview)과 진열 요청(onSubmit)을 이어서 부른다. 반려된 수정본 그대로면 서버가 409 CONFLICT로 거부하므로
 * 새 수정본을 저장한 뒤 새 Idempotency-Key로 보낸다(api/productSubmitAttempts.ts: 저장하면 reset). 타겟 수정은 API·스키마에 필드가 없어 두지 않았다.
 */
export interface ProductResubmitConfig {
  /** 반려 사유(최신 심사의 reason). 없으면 사유가 없다는 문구를 보인다. */
  rejectionReason: string | null;
  /** 반려한 시각(reviewedAt, ISO 8601 UTC). 없으면 날짜를 쓰지 않는다. */
  rejectedAt: string | null;
  /** "취소"가 돌아갈 주소(기업 관리자 페이지 SCR-016). */
  cancelTo: string;
  /** 재요청을 보낸 뒤 완료 카드의 "새 상품 만들기". */
  onNewProduct: () => void;
}

export interface ProductCreatePageProps {
  /** 있으면 반려 상품 재요청 화면(SCR-022)으로 그린다. 시작 방식 탭·임시 저장·최종 미리보기 단계가 없다. */
  resubmit?: ProductResubmitConfig;
  /** GET /categories 목록(평평한 목록). 불러오는 중·실패면 비워 둔다. */
  categories?: readonly CategoryItem[];
  isCategoryLoading?: boolean;
  /** 분류 목록 조회 실패(Figma에 없는 상태). */
  categoryLoadError?: LoadError;
  onRetryCategories?: () => void;
  /** 고른 소분류의 가격 참고 상태. */
  priceReference: PriceReferenceState;
  onRetryPriceReference?: () => void;
  /** 소분류를 고르거나(id) 지우면(null) 알린다. 가격 참고 조회에 쓴다. */
  onSubCategoryChange?: (categoryId: number | null) => void;
  /** 상태 미리보기용 금지어 감지 표시. 실제 결과는 수정본 저장 응답(productCheck)에서 받아 이 화면이 직접 보인다. */
  forbiddenHits?: readonly ForbiddenHit[];
  /**
   * 최종 미리보기. 필수값·형식 검사를 통과했을 때만 부른다.
   * Promise를 돌려주면 수정본을 저장하는 동안 버튼을 막고, 저장되고 검사를 통과했을 때만 SCR-020으로 넘어간다.
   * 아무것도 돌려주지 않으면(저장 없는 상태 미리보기) 바로 넘어간다.
   */
  onRequestPreview?: (draft: ProductDraftInput) => Promise<PreviewSaveOutcome> | void;
  /** "임시 저장". 브라우저에 담고 저장 시각(ISO)을 돌려준다. 담지 못했으면 null. */
  onSaveDraft?: (values: ProductCreateValues) => string | null;
  /** 새 상품 만들기(SCR-021)를 눌렀을 때. 등록 건을 새로 만들게 한다. */
  onNewProduct?: () => void;
  /** 처음 채워 둘 값(상태 미리보기·1차 분석 결과 채우기용). */
  initialValues?: Partial<ProductCreateValues>;
  /** 처음부터 최종 미리보기를 누른 상태로 그린다(입력 오류 상태 미리보기). */
  initialHasSubmitAttempt?: boolean;
  /** 대표 이미지 상태(useProductImageUpload). */
  image?: ProductImageState;
  /** 형식·크기 검사를 통과한 파일만 넘긴다. */
  onSelectImage?: (file: File) => void;
  onRemoveImage?: () => void;
  onRetryImageUpload?: () => void;
  /** 처음부터 형식·크기 위반을 보인다(상태 미리보기용). */
  initialImageSelectionError?: ImageSelectionError;
  /**
   * SCR-020 "확정 및 진열 요청". 검사 통과·확인 동의일 때만 부른다.
   * Promise를 돌려주면 요청하는 동안 버튼을 막고, 접수됐을 때만 완료(SCR-021)로 넘어간다. 실패는 SCR-020에서 보인다.
   * 아무것도 돌려주지 않으면(요청 없는 상태 미리보기) 바로 완료로 넘어간다.
   */
  onSubmit?: (draft: ProductDraftInput) => Promise<SubmitOutcome> | void;
  /**
   * 최신 수정본 문구 검사 결과(상태 미리보기용). 방금 저장한 응답의 검사 결과가 있으면 그것을 먼저 쓰고,
   * 둘 다 없으면 forbiddenHits(목 상태)에서 만든다: 걸린 표현이 없으면 통과.
   */
  productCheck?: ProductCheck | null;
  /** 상태 미리보기용 처음 단계와 SCR-020 확인 동의. */
  initialStep?: ProductCreateStep;
  initialIsAgreed?: boolean;
  /** 설명 초안 에이전트 카드 아래 자리(데스크톱 오른쪽 열). */
  aside?: ReactNode;
  /**
   * 설명 초안(2차) 접수·작업 조회(POST /intro-drafts, GET /ai-jobs/{jobId}). 운영 화면은 api/introDrafts.ts의 introDraftApi를 넣는다.
   * 없으면 "✧ 설명 초안 만들기"는 입력 검사만 하고 요청하지 않는다(상태 미리보기).
   */
  introDraftApi?: IntroDraftApi;
  /**
   * 대표 이미지 AI 생성(POST /product-image-generations, GET /ai-jobs/{jobId}, ROC-306). 운영 화면은 api/imageGenerations.ts의 imageGenerationApi를 넣는다.
   * 없으면 "사진 올리기"·"AI로 만들기" 버튼 줄 없이 파일 상자만 그린다(상태 미리보기).
   */
  imageGenerationApi?: ImageGenerationApi;
  /** 이 상품 작성 한 번에 하나인 생성 그룹 id(uuid). 다시 만들기 횟수를 이 단위로 센다. 컨테이너가 만들어 임시 저장과 함께 보관한다. */
  generationGroupId?: string;
  /** 결과 카드의 "적용". 대표 이미지를 그 생성 이미지로 바꾼다(수정본의 mainProductImageId가 image.id가 된다). */
  onApplyGeneratedImage?: (image: GeneratedImage) => void;
  /** 처음부터 결과 카드·진행·오류가 보이는 상태로 그린다(화면 상태 미리보기용). */
  initialImageGeneration?: ImageGenerationState;
  /** 시작 방식. 1차 분석에서 왔으면 idea(탭·단계가 1차 경로로 보인다, 50:347). 기본은 바로 만들기. */
  route?: CreateRoute;
  onRouteChange?: (route: CreateRoute) => void;
  /** 입력 카드 위 안내. 1차 결과를 불러왔을 때 그 요약(50:400)을 넘긴다. 없으면 바로 만들기 안내. */
  routeNotice?: ReactNode;
  /** 텍스트·선택 입력이 바뀌면 전체 값을 알린다. 시작 방식 탭을 떠날 때 자동 보관하는 데 쓴다(ROC-41). */
  onValuesChange?: (values: ProductCreateValues) => void;
}

/** 재요청 화면 맨 위 반려 사유(Figma 50:954). 운영자 이름은 응답에 없어 "운영자"로만 쓴다. */
function rejectionText({ rejectionReason, rejectedAt }: ProductResubmitConfig): string {
  const reason = rejectionReason?.trim() || REJECTION_WITHOUT_REASON;
  const date = rejectedAt ? ` · ${formatReviewDay(rejectedAt)}` : '';
  return `반려 사유 (운영자${date}): ${reason}`;
}

function sortByOrder(items: CategoryItem[]): CategoryItem[] {
  return items.sort((a, b) => a.sortOrder - b.sortOrder);
}

function categoryOptionLabel(category: CategoryItem): string {
  return category.isOpen ? category.name : `${category.name} (준비 중)`;
}

function CategoryOptions({ items }: { items: readonly CategoryItem[] }) {
  return items.map((category) => (
    <option key={category.id} value={category.id} disabled={!category.isOpen}>
      {categoryOptionLabel(category)}
    </option>
  ));
}

/**
 * SCR-019 상품 페이지 작성 · 바로 만들기(1차 분석 없이 시작). Figma 193:3440(데스크톱)·53:1312(모바일 구성)·50:537(입력 오류).
 * 왼쪽 입력 카드(상품 정보·가격 참고·상세 설명·대표 이미지)와 오른쪽 실시간 미리보기(ROC-45)를 그린다.
 * 설명 초안 에이전트(ROC-41/42)는 aside 자리에 들어간다.
 */
export function ProductCreatePage({
  categories,
  isCategoryLoading = false,
  categoryLoadError,
  onRetryCategories,
  priceReference,
  onRetryPriceReference,
  onSubCategoryChange,
  forbiddenHits: previewForbiddenHits = [],
  onRequestPreview,
  onSaveDraft,
  onNewProduct,
  initialValues,
  initialHasSubmitAttempt = false,
  image = EMPTY_IMAGE,
  onSelectImage,
  onRemoveImage,
  onRetryImageUpload,
  imageGenerationApi,
  generationGroupId,
  onApplyGeneratedImage,
  initialImageGeneration,
  initialImageSelectionError,
  onSubmit,
  productCheck,
  initialStep = 'edit',
  initialIsAgreed = false,
  aside,
  introDraftApi,
  route = 'direct',
  onRouteChange,
  routeNotice,
  onValuesChange,
  resubmit,
}: ProductCreatePageProps) {
  const [step, setStep] = useState<ProductCreateStep>(initialStep);
  const introDraft = useIntroDraft(introDraftApi ?? NO_INTRO_DRAFT_API);
  const introDraftState = introDraft.state;
  const imageGeneration = useImageGeneration(
    imageGenerationApi ?? NO_IMAGE_GENERATION_API,
    initialImageGeneration,
  );
  const isImageGenerationShown =
    imageGenerationApi !== undefined && generationGroupId !== undefined;
  // 결과 카드에서 "적용"을 누른 뒤 카드가 사라지면 포커스를 대표 이미지 파일 줄로 옮긴다(누른 버튼이 사라지기 때문).
  const focusImageAfterApplyRef = useRef(false);
  // "사진 올리기"(대표 이미지 AI 생성 영역)가 파일 선택창을 여는 손잡이.
  const imageFieldRef = useRef<ProductImageFieldHandle>(null);
  // 상태 미리보기용 목 문구 검사(forbiddenHits)의 검사 시각. 실제 값은 수정본 저장 응답의 checkedAt이다.
  const [mockCheckedAt] = useState(() => new Date().toISOString());
  // 수정본 저장 상태. 저장하는 동안 버튼을 막고, 서버가 돌려준 칸별 오류·금지어·검사 결과를 보인다.
  const [isSaving, setIsSaving] = useState(false);
  const [serverErrors, setServerErrors] = useState<ProductCreateErrors>({});
  const [serverImageError, setServerImageError] = useState<string>();
  const [saveError, setSaveError] = useState<LoadError>();
  const [serverHits, setServerHits] = useState<readonly ForbiddenHit[]>();
  const [savedCheck, setSavedCheck] = useState<ProductCheck | null>();
  // 진열 요청 상태(SCR-020). 요청하는 동안 버튼을 막고, 실패하면 서버 오류 안내를 보인다.
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<LoadError>();
  // isSubmitting은 다음 렌더에야 바뀌므로, 같은 렌더 안의 연속 클릭은 이 ref로 막는다.
  const submitInFlightRef = useRef(false);
  /*
   * 재요청(SCR-022)의 키 흐름(frontend ADR 2026-11-04-product-submit-idempotency-key). 이벤트 처리에서만 읽고 쓴다.
   * - lastSavedRef: 마지막으로 저장에 성공한 수정본 입력(JSON). 저장하면 진열 요청 키가 버려진다.
   * - unknownSubmitRef: 저장한 수정본의 진열 요청 결과를 모르는 상태(연결 실패·5xx 등)일 때 그 입력(JSON).
   *   다시 눌렀을 때 입력이 이와 같으면 저장 없이 같은 키로 보내고, 고쳤으면 저장해 새 키로 보낸다.
   */
  const lastSavedRef = useRef<string | null>(null);
  const unknownSubmitRef = useRef<string | null>(null);
  // 임시 저장(브라우저). 저장 시각이 있으면 안내를, 저장하지 못했으면 오류를 보인다.
  const [draftSavedAt, setDraftSavedAt] = useState<string>();
  const [isDraftSaveFailed, setIsDraftSaveFailed] = useState(false);
  const [isDraftEmpty, setIsDraftEmpty] = useState(false);
  const [values, setValues] = useState<ProductCreateValues>({
    ...EMPTY_PRODUCT_CREATE_VALUES,
    ...initialValues,
  });
  // 설명 초안 요청 전 검사·접수 거절로 칸에 보이는 오류. 최종 미리보기 오류(validationErrors)와 따로 두어 요약 문구에 섞이지 않게 한다.
  const [draftErrors, setDraftErrors] = useState<ProductCreateErrors>({});
  // 상세 설명 칸에 채운 초안의 검사 결과·확인할 숫자. 직접 고치면 더 이상 이 초안의 결과가 아니라 지운다.
  const [introDraftResult, setIntroDraftResult] = useState<IntroDraftResult>();
  // 쓴 글이 있어 덮어써도 되는지 묻는 중인 초안.
  const [pendingIntroDraft, setPendingIntroDraft] = useState<IntroDraftResult>();
  // 초안은 버튼을 누른 뒤 한참 만에 도착한다. 그 사이 고친 값을 잃지 않으려고 최신 입력값을 ref에 둔다(이벤트·비동기 처리에서만 읽는다).
  const latestValuesRef = useRef<ProductCreateValues>({
    ...EMPTY_PRODUCT_CREATE_VALUES,
    ...initialValues,
  });
  const [hasSubmitAttempt, setHasSubmitAttempt] = useState(initialHasSubmitAttempt);
  const [imageSelectionError, setImageSelectionError] = useState<ImageSelectionError | null>(
    initialImageSelectionError ?? null,
  );
  // 같은 오류가 연달아 나도 다시 알리도록 파일을 고를 때마다 늘린다(ProductImageField 알림 영역 key).
  const [imageSelectionAttempt, setImageSelectionAttempt] = useState(0);
  const baseId = useId();
  const fieldId = (field: ProductCreateFieldName) => `${baseId}-${field}`;
  const priceReferenceId = `${baseId}-price-reference`;
  const unitLabelHelpId = `${baseId}-unit-label-help`;
  const infoHeadingId = `${baseId}-info-heading`;
  const descriptionHeadingId = `${baseId}-description-heading`;
  const imageHeadingId = `${baseId}-image-heading`;
  const imageFieldId = `${baseId}-image`;
  const previewButtonId = `${baseId}-preview-button`;
  const previewHintId = `${baseId}-preview-hint`;
  const descriptionCountId = `${baseId}-description-count`;
  const descriptionLimitHintId = `${baseId}-description-limit-hint`;
  /*
   * 상품 정보 입력(SCR-019)으로 돌아온 뒤 포커스를 옮길 곳.
   * '← 수정'(SCR-020)은 누른 곳인 최종 미리보기 버튼, '새 상품 만들기'(SCR-021)는 첫 칸인 상품명.
   */
  const focusOnEditRef = useRef<string | null>(null);

  useEffect(() => {
    latestValuesRef.current = values;
  }, [values]);

  useEffect(() => {
    if (step !== 'edit' || !focusOnEditRef.current) return;
    document.getElementById(focusOnEditRef.current)?.focus();
    focusOnEditRef.current = null;
  }, [step]);

  const hasImageCandidate = imageGeneration.state.candidate !== undefined;
  useEffect(() => {
    if (!focusImageAfterApplyRef.current || hasImageCandidate) return;
    focusImageAfterApplyRef.current = false;
    document.getElementById(imageFieldId)?.focus();
  }, [hasImageCandidate, imageFieldId, image]);

  function handleEdit() {
    focusOnEditRef.current = previewButtonId;
    // 진열 요청 오류는 고치기 전 내용에 대한 것이라 지운다. 금지어 검사 결과는 다시 저장해야 바뀐다.
    setSubmitError(undefined);
    setStep('edit');
  }

  const allCategories = categories ?? [];
  // 운영 대분류는 하나라 이름을 비교하지 않고 응답의 첫 depth 1을 쓴다.
  const topCategory = sortByOrder(allCategories.filter((item) => item.depth === 1))[0];
  const midCategories = sortByOrder(
    allCategories.filter((item) => item.depth === 2 && item.parentCategoryId === topCategory?.id),
  );
  const subCategories = values.midCategoryId
    ? sortByOrder(
        allCategories.filter(
          (item) => item.depth === 3 && item.parentCategoryId === Number(values.midCategoryId),
        ),
      )
    : [];
  const isCategoryUnavailable = isCategoryLoading || Boolean(categoryLoadError);

  // 오류는 최종 미리보기를 누른 뒤부터 보이고, 값을 고치면 바로 다시 계산한다(입력은 그대로 둔다).
  const validationErrors: ProductCreateErrors = hasSubmitAttempt
    ? validateProductCreate(values)
    : {};
  // 저장한 응답의 감지 결과가 있으면 그것(고친 칸은 이미 빠져 있다)을, 없으면 상태 미리보기용 값을 쓴다.
  const forbiddenHits = serverHits ?? previewForbiddenHits;
  const forbiddenByField = new Map(
    forbiddenHits.filter((hit) => hit.words.length > 0).map((hit) => [hit.field, hit.words]),
  );
  const imageIssue = hasSubmitAttempt ? imageIssueOf(image) : undefined;
  const errorSummary = buildErrorSummary({
    errors: { ...serverErrors, ...validationErrors },
    values,
    forbiddenHits,
    imageIssue,
  });
  const imageRequiredMessage =
    imageIssue === 'uploading'
      ? IMAGE_UPLOADING_MESSAGE
      : imageIssue === 'missing'
        ? IMAGE_MISSING_MESSAGE
        : serverImageError;
  const isFormEmpty = isProductCreateEmpty(values) && image.status === 'empty';
  // 지금 입력으로 만든 대표 이미지 생성 요청. 상품명·소분류·핵심 특징이 비면 null이라 "AI로 만들기"를 누를 수 없다.
  const imageRequest = generationGroupId
    ? buildImageGenerationRequest(values, generationGroupId)
    : null;
  const imageSignature = imageRequest ? imageInputSignature(imageRequest) : null;
  // 결과 카드(적용 전)와 생성 중 진행 표시가 파일 상자 자리를 대신한다.
  const isImageBoxHidden =
    isImageGenerationShown &&
    (imageGeneration.state.isRunning || imageGeneration.state.candidate !== undefined);
  // 입력값에서 계산한다. 직접 입력·AI 초안·불러온 임시 저장 모두 칸의 값 기준이다(ADR-068).
  const descriptionCount = descriptionLength(values.description);
  const isDescriptionTooLong = descriptionCount > DESCRIPTION_MAX_LENGTH;
  const midCategoryName = midCategories.find(
    (item) => String(item.id) === values.midCategoryId,
  )?.name;
  const subCategory = subCategories.find((item) => String(item.id) === values.subCategoryId);
  const subCategoryName = subCategory?.name;
  // 고른 소분류에서 계산할 수 있어 상태로 두지 않는다. 소분류를 바꿔 단위가 달라져도 입력한 숫자는 그대로 둔다.
  const totalAmountUnit = subCategory?.amountUnit ?? TOTAL_AMOUNT_UNIT_UNSELECTED;

  function fieldError(field: ProductCreateFieldName): string | undefined {
    // 500자 초과는 최종 미리보기를 누르기 전에도 바로 보이고, 다른 칸 오류보다 먼저 보인다(막힌 이유라서).
    if (field === 'description' && isDescriptionTooLong) return DESCRIPTION_TOO_LONG_MESSAGE;
    if (validationErrors[field]) return validationErrors[field];
    if (serverErrors[field]) return serverErrors[field];
    if (draftErrors[field]) return draftErrors[field];
    const words = forbiddenByField.get(field);
    return words ? forbiddenWordMessage(words) : undefined;
  }

  // 가격 참고가 있으면 가격 오류 문구에 중앙값·25~75% 구간을 함께 쓰고 아래 가격 참고 줄은 숨긴다(Figma 50:537).
  const unitLabelError = fieldError('unitLabel');
  const priceError = fieldError('price');
  const isPriceErrorWithStats = Boolean(priceError) && priceReference.status === 'ok';
  const priceErrorMessage =
    priceError && priceReference.status === 'ok'
      ? `${priceError} 가격 참고: ${priceStatsSummary(priceReference.stats)}`
      : priceError;

  /**
   * 입력값을 바꾸고 바뀐 전체 값을 알린다(탭 전환 자동 보관, ROC-41). 이벤트마다 지금 값에서 계산한다.
   * 이벤트가 아니라 이전 렌더의 함수가 늦게 부르는 경우(설명 초안 도착)는 base에 최신 값(latestValuesRef)을 넘긴다.
   */
  function changeValues(patch: Partial<ProductCreateValues>, base: ProductCreateValues = values) {
    const next = { ...base, ...patch };
    setValues(next);
    onValuesChange?.(next);
    clearServerFeedback(Object.keys(patch) as ProductCreateFieldName[]);
    // 임시 저장 성공·빈 입력 안내는 누른 때의 입력을 말한다. 고친 뒤에도 남으면 지금 화면이 저장된 것처럼 보인다.
    // 저장 실패 오류는 저장되지 않은 사실이 그대로라 남긴다. 대표 이미지는 임시 저장 대상이 아니라 여기서 다루지 않는다.
    setDraftSavedAt(undefined);
    setIsDraftEmpty(false);
  }

  /** 고친 칸의 서버 오류 문구와 금지어 감지 표시를 지운다(다시 저장하면 서버가 다시 검사한다). */
  function clearServerFeedback(fields: readonly ProductCreateFieldName[]) {
    setServerErrors((previous) => {
      if (!fields.some((field) => previous[field])) return previous;
      const next = { ...previous };
      for (const field of fields) delete next[field];
      return next;
    });
    setServerHits((previous) => previous?.filter((hit) => !fields.includes(hit.field)));
    setDraftErrors((previous) => {
      if (!fields.some((field) => previous[field])) return previous;
      const next = { ...previous };
      for (const field of fields) delete next[field];
      return next;
    });
  }

  function updateField(field: ProductCreateFieldName) {
    return (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      changeValues({ [field]: event.target.value });
    };
  }

  function handleDescriptionChange(
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) {
    setIntroDraftResult(undefined);
    updateField('description')(event);
  }

  /** 초안을 상세 설명 칸에 채운다. 채운 내용은 실시간 미리보기에도 바로 반영된다. */
  function applyIntroDraft(result: IntroDraftResult) {
    // 초안은 한참 뒤 도착하므로, 요청한 때의 값이 아니라 그 사이 고친 값을 기준으로 상세 설명만 바꾼다.
    changeValues({ description: result.description }, latestValuesRef.current);
    setIntroDraftResult(result);
  }

  /**
   * "✧ 설명 초안 만들기". 필수 칸이 비었거나 형식이 맞지 않으면 요청하지 않고 그 칸에 안내한다.
   * 초안이 오면 칸이 비어 있을 때 바로 채우고, 쓴 글이 있으면 바꿀지 묻는다(그 사이 쓴 글도 지금 값으로 본다).
   * 검사(productCheck)가 fail이어도 채우고 경고한다. 근거: docs/adr/2026-11-10-intro-draft-fill-and-check-fail.md
   */
  async function handleRequestIntroDraft() {
    if (introDraftState.status === 'running') return;
    const { errors, request } = buildIntroDraftRequest(values);
    setDraftErrors(errors);
    if (!request) {
      focusFirstProblemField(errors, [], false);
      return;
    }
    if (!introDraftApi) return;
    setIntroDraftResult(undefined);
    const outcome = await introDraft.start(request);
    if (!outcome || outcome.status === 'failed') return;
    if (outcome.status === 'rejected') {
      setDraftErrors(outcome.fieldErrors);
      focusFirstProblemField(outcome.fieldErrors, [], false);
      return;
    }
    if (latestValuesRef.current.description.trim()) setPendingIntroDraft(outcome.result);
    else applyIntroDraft(outcome.result);
  }

  function handleConfirmReplaceDescription() {
    if (pendingIntroDraft) applyIntroDraft(pendingIntroDraft);
    setPendingIntroDraft(undefined);
  }

  function handleMidCategoryChange(event: ChangeEvent<HTMLSelectElement>) {
    changeValues({ midCategoryId: event.target.value, subCategoryId: '' });
    onSubCategoryChange?.(null);
  }

  function handleSubCategoryChange(event: ChangeEvent<HTMLSelectElement>) {
    const subCategoryId = event.target.value;
    changeValues({ subCategoryId });
    onSubCategoryChange?.(subCategoryId ? Number(subCategoryId) : null);
  }

  function handleImageFile(file: File) {
    setServerImageError(undefined);
    const error = validateImageFile(file);
    setImageSelectionError(error);
    setImageSelectionAttempt((attempt) => attempt + 1);
    if (error) return;
    // 이미지를 고르면 '입력 없음' 임시 저장 안내는 더 이상 맞지 않는다. 저장 성공 안내·실패 오류는 이미지와 관계없어 그대로 둔다.
    setIsDraftEmpty(false);
    onSelectImage?.(file);
  }

  /** "✧ AI로 만들기"·"다시 만들기". 입력이 같거나 진행 중이면 보내지 않는다(훅이 막는다). */
  function handleGenerateImage() {
    if (!imageRequest) return;
    void imageGeneration.start(imageRequest);
  }

  /** 결과 카드의 "적용". 생성 이미지를 대표 이미지로 바꾸고 카드를 닫는다. */
  function handleApplyGeneratedImage() {
    const candidate = imageGeneration.state.candidate;
    if (!candidate) return;
    setServerImageError(undefined);
    setImageSelectionError(null);
    setIsDraftEmpty(false);
    focusImageAfterApplyRef.current = true;
    onApplyGeneratedImage?.(candidate.image);
    imageGeneration.dismissCandidate();
  }

  function handleRemoveImage() {
    setIsDraftEmpty(false);
    setServerImageError(undefined);
    setImageSelectionError(null);
    onRemoveImage?.();
  }

  /** 오류가 있는 첫 칸(화면 순서)이나 금지어가 감지된 첫 칸으로 포커스를 옮긴다. */
  function focusFirstProblemField(
    errors: ProductCreateErrors,
    hits: readonly ForbiddenHit[],
    hasImageError: boolean,
  ) {
    const hitFields = new Set(hits.map((hit) => hit.field));
    const field = PRODUCT_CREATE_FIELD_ORDER.find((name) => errors[name] || hitFields.has(name));
    if (field) document.getElementById(fieldId(field))?.focus();
    else if (hasImageError) document.getElementById(imageFieldId)?.focus();
  }

  /** 저장 결과를 화면에 반영한다. 저장됐고 문구 검사도 통과했을 때만 true(다음 단계로 갈 수 있다). */
  function applySaveOutcome(outcome: PreviewSaveOutcome): boolean {
    if (outcome.status === 'failed') {
      const { fieldErrors, imageError, error } = outcome.failure;
      setServerErrors(fieldErrors);
      setServerImageError(imageError);
      setSaveError(error);
      setServerHits(undefined);
      focusFirstProblemField(fieldErrors, [], imageError !== undefined);
      return false;
    }
    const { productCheck: check } = outcome;
    const hits = check ? toForbiddenHits(check.hits) : [];
    setSavedCheck(check);
    setServerHits(hits);
    // 금지어가 있어도 저장은 됐다. SCR-019에 머물며 감지 단어를 보이고, 고친 뒤 다시 최종 미리보기를 누르면 다시 검사한다.
    if (check?.result === 'fail') {
      focusFirstProblemField({}, hits, false);
      return false;
    }
    return true;
  }

  /**
   * 수정본을 저장한다. 통과하면 최종 미리보기(SCR-020)로 넘어간다.
   * 재요청 화면(SCR-022)에는 최종 미리보기가 없어, 통과하면 바로 진열 요청을 보낸다.
   */
  async function saveAndContinue(request: Promise<PreviewSaveOutcome>, draft: ProductDraftInput) {
    setIsSaving(true);
    setSaveError(undefined);
    setServerErrors({});
    setServerImageError(undefined);
    setSubmitError(undefined);
    let isPassed = false;
    try {
      const outcome = await request;
      isPassed = applySaveOutcome(outcome);
      // 새 수정본이 저장됐다. 남아 있던 진열 요청 키는 버려졌으므로 결과를 모르는 상태도 끝난다(금지어가 걸려도 저장은 됐다).
      if (outcome.status === 'saved') {
        lastSavedRef.current = JSON.stringify(draft);
        unknownSubmitRef.current = null;
      }
    } catch (error) {
      console.warn('[product-create] 수정본 저장 요청이 예기치 않게 실패했습니다.', error);
      applySaveOutcome({ status: 'failed', failure: toSaveFailure(error) });
    } finally {
      setIsSaving(false);
    }
    if (!isPassed) return;
    if (resubmit) await handleFinalSubmit(draft);
    else setStep('final');
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving || isDescriptionTooLong) return;
    setHasSubmitAttempt(true);
    const errors = validateProductCreate(values);
    const firstErrorField = PRODUCT_CREATE_FIELD_ORDER.find((field) => errors[field]);
    if (firstErrorField) {
      document.getElementById(fieldId(firstErrorField))?.focus();
      return;
    }
    if (image.status !== 'uploaded') {
      document.getElementById(imageFieldId)?.focus();
      return;
    }
    const draft = toProductDraftInput(values, image.image.id);
    if (!draft) return;
    // 재요청: 저장한 수정본의 진열 요청 결과를 모르는 채 같은 내용으로 다시 누르면 저장하지 않고 같은 키로 다시 보낸다.
    if (resubmit && unknownSubmitRef.current === JSON.stringify(draft)) {
      void handleFinalSubmit(draft);
      return;
    }
    const request = onRequestPreview?.(draft);
    // 저장 요청이 없으면(저장 없는 상태 미리보기) 저장 없이 다음 단계로 간다. 입력값·이미지 상태는 이 화면이 그대로 들고 있다.
    if (!request) {
      if (resubmit) void handleFinalSubmit(draft);
      else setStep('final');
      return;
    }
    void saveAndContinue(request, draft);
  }

  function handleSaveDraft() {
    if (isDescriptionTooLong) return;
    setDraftSavedAt(undefined);
    setIsDraftSaveFailed(false);
    // 아무것도 입력하지 않았으면 저장하지 않는다(이전 임시 저장을 빈 값으로 덮어쓰지 않도록). 버튼은 Figma(193:3440)대로 눌러지게 둔다.
    const isEmpty = isProductCreateEmpty(values);
    setIsDraftEmpty(isEmpty);
    if (isEmpty) return;
    const savedAt = onSaveDraft?.(values) ?? null;
    setDraftSavedAt(savedAt ?? undefined);
    setIsDraftSaveFailed(savedAt === null);
  }

  // SCR-020 검사·미리보기 값. 입력값 기준으로 판정한다(ROC-174).
  const finalDraft =
    image.status === 'uploaded' ? toProductDraftInput(values, image.image.id) : null;
  const isRequiredFilled = Object.keys(validateProductCreate(values)).length === 0;
  const finalProductCheck: ProductCheck | null =
    savedCheck !== undefined
      ? savedCheck
      : productCheck !== undefined
        ? productCheck
        : mockProductCheck(previewForbiddenHits, values, mockCheckedAt);

  function applySubmitOutcome(outcome: SubmitOutcome) {
    if (outcome.status === 'submitted') {
      unknownSubmitRef.current = null;
      setStep('complete');
      return;
    }
    const { check, error, isResultUnknown, fieldErrors, imageError } = outcome.failure;
    // 결과를 모르면 저장한 수정본을 기억한다. 업무 오류(4xx)면 키가 버려져 다음 요청은 새 키라 기억하지 않는다.
    unknownSubmitRef.current = isResultUnknown ? lastSavedRef.current : null;
    // 금지어 검사 미통과는 최종 미리보기의 검사 상태(Figma 51:1061)로 보인다. 입력은 그대로 남는다.
    if (check) setSavedCheck(check);
    // 재요청 화면은 입력칸이 보이므로 필수값·형식 오류(REQUIRED_FIELD_MISSING·INVALID_INPUT)를 해당 칸에 보이고 위 안내는 두지 않는다.
    const isShownOnFields =
      resubmit !== undefined &&
      (Object.keys(fieldErrors ?? {}).length > 0 || imageError !== undefined);
    if (isShownOnFields) {
      setServerErrors(fieldErrors ?? {});
      setServerImageError(imageError);
      setSubmitError(undefined);
      focusFirstProblemField(fieldErrors ?? {}, [], imageError !== undefined);
      return;
    }
    setSubmitError(check ? undefined : error);
    // 재요청 화면에는 검사 상태 화면이 없어, 감지된 표현을 해당 칸에 보이고 첫 칸으로 포커스를 옮긴다.
    if (resubmit && check) {
      const hits = toForbiddenHits(check.hits);
      setServerHits(hits);
      focusFirstProblemField({}, hits, false);
    }
  }

  /*
   * 확정 및 진열 요청. onSubmit이 Promise를 돌려주면 요청하는 동안 버튼을 막고,
   * 접수됐을 때만 완료(SCR-021)로 넘어간다. 실패(400·409 등)면 최종 미리보기에 머물며 오류를 보인다.
   * onSubmit이 없으면(요청 없는 상태 미리보기) 바로 완료로 넘어간다.
   */
  async function handleFinalSubmit(draft: ProductDraftInput | null = finalDraft) {
    if (!draft || submitInFlightRef.current) return;
    const request = onSubmit?.(draft);
    if (!request) {
      setStep('complete');
      return;
    }
    submitInFlightRef.current = true;
    setIsSubmitting(true);
    setSubmitError(undefined);
    try {
      applySubmitOutcome(await request);
    } catch (error) {
      console.warn('[product-create] 진열 요청이 예기치 않게 실패했습니다.', error);
      applySubmitOutcome({ status: 'failed', failure: toSubmitFailure(error) });
    } finally {
      submitInFlightRef.current = false;
      setIsSubmitting(false);
    }
  }

  /*
   * 사용자 결정(ROC-43): 모바일은 Figma 우선. SCR-021 모바일(171:3525)은 완료 카드만 있어,
   * 완료 단계에서는 xl 미만에서 상단 링크·제목·단계 표시를 숨긴다. 데스크톱(171:3376)은 그대로다.
   */
  const isCompleteMobileCardOnly = step === 'complete';
  const isBusy = isSaving || isSubmitting;
  const isIntroDraftRunning = introDraftState.status === 'running';

  /** 새 상품 만들기: 입력·대표 이미지·검사 상태를 비우고 상품 정보 입력으로 돌아간다(바로 만들기 경로). */
  function handleNewProduct() {
    setValues(EMPTY_PRODUCT_CREATE_VALUES);
    onValuesChange?.(EMPTY_PRODUCT_CREATE_VALUES);
    setDraftErrors({});
    setIntroDraftResult(undefined);
    setPendingIntroDraft(undefined);
    introDraft.reset();
    imageGeneration.reset();
    setHasSubmitAttempt(false);
    setImageSelectionError(null);
    setServerErrors({});
    setServerImageError(undefined);
    setSaveError(undefined);
    setServerHits(undefined);
    setSavedCheck(undefined);
    setDraftSavedAt(undefined);
    setIsDraftSaveFailed(false);
    setIsDraftEmpty(false);
    onRemoveImage?.();
    onSubCategoryChange?.(null);
    onNewProduct?.();
    focusOnEditRef.current = fieldId('name');
    setStep('edit');
  }

  return (
    <main
      data-screen-id={resubmit ? RESUBMIT_SCREEN_ID : SCREEN_ID[step]}
      className={cx(
        'mx-auto flex w-full max-w-360 flex-col gap-4 px-4 pt-5 pb-6 xl:gap-5 xl:px-36 xl:pt-8 xl:pb-12',
        // SCR-021 모바일(171:3535)은 완료 카드가 위 16px부터 시작한다.
        isCompleteMobileCardOnly && 'max-xl:pt-4',
      )}
    >
      {/* 완료 단계 모바일은 제목을 화면에서만 숨겨 페이지 h1은 남긴다. 모바일 프레임(53:1312)에는 시작 방식 탭이 없다. */}
      <CreateFlowHeader
        route={resubmit ? 'idea' : route}
        onRouteChange={onRouteChange}
        {...(resubmit && {
          title: ROUTES.bizProductEdit.screenName,
          description: RESUBMIT_DESCRIPTION,
          hasRouteTabs: false,
          isStepsMobileOnly: true,
        })}
        steps={route === 'idea' || resubmit ? IDEA_ROUTE_STEPS : DIRECT_ROUTE_STEPS}
        currentStepIndex={
          resubmit && step === 'edit'
            ? RESUBMIT_STEP_INDEX
            : (route === 'idea' ? IDEA_STEP_INDEX : DIRECT_STEP_INDEX)[step]
        }
        mobile={{
          backLink: !isCompleteMobileCardOnly,
          title: !isCompleteMobileCardOnly,
          steps: !isCompleteMobileCardOnly,
        }}
      />

      {step === 'complete' ? (
        <ProductSubmitComplete
          summary={{
            imageUrl: imagePreviewUrl(image) ?? '',
            name: values.name.trim(),
            metaText: [
              [topCategory?.name, midCategoryName, subCategoryName].filter(Boolean).join(' > '),
              finalDraft ? formatPrice(finalDraft.price) : '',
              values.unitLabel.trim(),
            ]
              .filter(Boolean)
              .join(' · '),
          }}
          onNewProduct={resubmit ? resubmit.onNewProduct : handleNewProduct}
        />
      ) : step === 'final' ? (
        <ProductFinalReview
          preview={{
            imageUrl: imagePreviewUrl(image) ?? '',
            categoryPath: [topCategory?.name, midCategoryName, subCategoryName]
              .filter(Boolean)
              .join(' > '),
            name: values.name.trim(),
            priceText: finalDraft ? formatPrice(finalDraft.price) : '',
            unitLabel: values.unitLabel.trim(),
            description: values.description.trim(),
            keywords: parseKeywords(values.keywords),
          }}
          isRequiredFilled={isRequiredFilled}
          hasImage={image.status === 'uploaded'}
          productCheck={finalProductCheck}
          onEdit={handleEdit}
          onSubmit={() => void handleFinalSubmit()}
          isSubmitting={isSubmitting}
          submitError={submitError}
          initialIsAgreed={initialIsAgreed}
        />
      ) : (
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start">
          <form
            noValidate
            onSubmit={handleSubmit}
            aria-label="상품 정보 입력"
            // 모바일은 칸 묶음 카드·미리보기 카드·버튼이 한 열에 이어지도록 form을 contents로 둔다(53:1322).
            className="max-xl:contents xl:flex xl:min-w-0 xl:flex-1 xl:flex-col xl:gap-4 xl:rounded-md xl:border xl:border-line xl:bg-surface xl:p-5"
          >
            <h2 className="text-h3 text-fg max-xl:hidden">
              {resubmit ? RESUBMIT_FORM_TITLE : '상품 페이지에 들어갈 정보를 입력해 주세요'}
            </h2>
            {resubmit && (
              <Notice tone="error">
                {rejectionText(resubmit)} — {RESUBMIT_REJECTION_GUIDE}
              </Notice>
            )}
            {errorSummary && <Notice tone="error">{errorSummary}</Notice>}
            {resubmit && submitError && <LoadErrorNotice error={submitError} />}
            {saveError && (
              <LoadErrorNotice
                error={{ ...saveError, message: saveError.message || SAVE_ERROR_MESSAGE }}
              />
            )}
            {draftSavedAt && <Notice tone="success">{productDraftSavedText(draftSavedAt)}</Notice>}
            {isDraftSaveFailed && <Notice tone="error">{DRAFT_SAVE_FAILED_MESSAGE}</Notice>}
            {isDraftEmpty && <Notice>{DRAFT_EMPTY_MESSAGE}</Notice>}
            {/* 재요청 데스크톱(Figma 50:935)에는 안내가 없고 모바일(195:3732)에만 불러온 입력 안내가 있다. */}
            {resubmit ? (
              routeNotice && <Notice className="xl:hidden">{routeNotice}</Notice>
            ) : (
              <Notice>{routeNotice ?? DIRECT_ROUTE_NOTICE}</Notice>
            )}

            {/* 모바일은 칸 묶음마다 카드(53:1331), 데스크톱은 한 카드 안에 이어서 놓는다(xl:contents). */}
            <section
              aria-labelledby={infoHeadingId}
              className="flex flex-col gap-3 max-xl:rounded-md max-xl:border max-xl:border-line max-xl:bg-surface max-xl:p-4 xl:contents"
            >
              <h2 id={infoHeadingId} className="text-panel text-fg xl:hidden">
                상품 정보
              </h2>
              <TextField
                id={fieldId('name')}
                label="상품명"
                required
                placeholder="예: 매콤 닭가슴살 컵밥"
                value={values.name}
                onChange={updateField('name')}
                errorMessage={fieldError('name')}
              />
              {categoryLoadError && (
                <LoadErrorNotice
                  error={{
                    ...categoryLoadError,
                    message: categoryLoadError.message || CATEGORY_LOAD_ERROR,
                  }}
                  onRetry={onRetryCategories}
                />
              )}
              <div className="flex flex-col gap-3 xl:flex-row">
                <SelectField
                  id={fieldId('midCategoryId')}
                  className="min-w-0 xl:flex-1"
                  label="중분류"
                  required
                  hint={topCategoryHint(topCategory?.name)}
                  value={values.midCategoryId}
                  onChange={handleMidCategoryChange}
                  disabled={isCategoryUnavailable}
                  aria-busy={isCategoryLoading || undefined}
                  errorMessage={fieldError('midCategoryId')}
                >
                  <option value="">중분류 선택</option>
                  <CategoryOptions items={midCategories} />
                </SelectField>
                <div className="flex min-w-0 flex-col gap-1.5 xl:flex-1">
                  <TextField
                    id={fieldId('price')}
                    label="테스트 가격 (원)"
                    required
                    inputMode="numeric"
                    placeholder="예: 3900"
                    value={values.price}
                    onChange={updateField('price')}
                    errorMessage={priceErrorMessage}
                    aria-describedby={isPriceErrorWithStats ? undefined : priceReferenceId}
                  />
                  {!isPriceErrorWithStats && (
                    <PriceReference
                      id={priceReferenceId}
                      state={priceReference}
                      onRetry={onRetryPriceReference}
                    />
                  )}
                </div>
              </div>
              <div className="flex flex-col gap-3 xl:flex-row">
                <SelectField
                  id={fieldId('subCategoryId')}
                  className="min-w-0 xl:flex-1"
                  label="소분류"
                  required
                  hint="필수 · 세분류가 있으면 함께 선택"
                  value={values.subCategoryId}
                  onChange={handleSubCategoryChange}
                  disabled={isCategoryUnavailable}
                  errorMessage={fieldError('subCategoryId')}
                >
                  <option value="">소분류 선택</option>
                  <CategoryOptions items={subCategories} />
                </SelectField>
                <TextField
                  id={fieldId('keywords')}
                  className="min-w-0 xl:flex-1"
                  label="검색 키워드"
                  hint={
                    <>
                      선택 <span className="max-xl:hidden">· 쉼표로 구분, 최대 10개</span>
                    </>
                  }
                  placeholder="쉼표로 구분 · 예: 닭가슴살, 컵밥"
                  value={values.keywords}
                  onChange={updateField('keywords')}
                  errorMessage={fieldError('keywords')}
                />
              </div>
              {/* 사용자 결정: 모바일은 Figma 우선, 데스크톱은 FR-007 전체 문구. 모바일(53:1312)에는 분류 안내·낱개 도움말이 없다. */}
              <p className="text-caption text-cap max-xl:hidden">
                분류는 네이버 쇼핑 카테고리를 그대로 씁니다 · 고른 분류 코드로 트렌드·가격 참고를
                조회해요.
              </p>
              {/* 낱개 도움말은 모바일에서 숨기므로 Field 도움말 대신 따로 두고 입력칸 설명으로 연결한다(오류가 있으면 오류 문구가 대신 보인다). */}
              <div className="flex flex-col gap-1.5">
                <TextField
                  id={fieldId('unitLabel')}
                  label="용량 · 구성"
                  required
                  placeholder="예: 250g · 1개"
                  value={values.unitLabel}
                  onChange={updateField('unitLabel')}
                  errorMessage={unitLabelError}
                  aria-describedby={unitLabelError ? undefined : unitLabelHelpId}
                />
                {!unitLabelError && (
                  <p id={unitLabelHelpId} className="text-caption text-cap max-xl:hidden">
                    낱개 상품만 등록할 수 있어요. 맛·색상 옵션은 받지 않아요.
                  </p>
                )}
              </div>
              <TextField
                id={fieldId('totalAmount')}
                label="전체 중량"
                required
                inputMode="decimal"
                placeholder="예: 600"
                suffix={totalAmountUnit}
                helperText={TOTAL_AMOUNT_HELP}
                value={values.totalAmount}
                onChange={updateField('totalAmount')}
                errorMessage={fieldError('totalAmount')}
              />
              <TextareaField
                id={fieldId('keyFeatures')}
                label="핵심 특징"
                required
                placeholder="예: 간편 조리 / 닭가슴살 사용 / 매콤한 맛"
                value={values.keyFeatures}
                onChange={updateField('keyFeatures')}
                errorMessage={fieldError('keyFeatures')}
              />
            </section>

            <section
              aria-labelledby={descriptionHeadingId}
              className="flex flex-col gap-3 max-xl:rounded-md max-xl:border max-xl:border-line max-xl:bg-surface max-xl:p-4 xl:gap-2"
            >
              <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
                <h2
                  id={descriptionHeadingId}
                  className="text-panel text-fg xl:min-w-0 xl:flex-1 xl:text-body-sm-strong"
                >
                  상품 상세 설명<span aria-hidden="true"> *</span>
                </h2>
                {/* 진행 중에는 Figma(193:3672) 비활성 버튼 "초안 만드는 중…"이고 다시 누를 수 없다. */}
                <Button
                  size="sm"
                  className="w-full xl:w-auto"
                  onClick={() => void handleRequestIntroDraft()}
                  disabled={isIntroDraftRunning}
                  aria-busy={isIntroDraftRunning || undefined}
                >
                  {isIntroDraftRunning ? (
                    <span>{INTRO_DRAFT_RUNNING_BUTTON_LABEL}</span>
                  ) : (
                    <span>
                      <span aria-hidden="true">✧ </span>
                      {INTRO_DRAFT_BUTTON_LABEL}
                    </span>
                  )}
                </Button>
              </div>
              <div className="flex flex-col gap-1.5">
                <TextareaField
                  id={fieldId('description')}
                  label="상품 상세 설명"
                  isLabelHidden
                  required
                  placeholder={descriptionPlaceholder(introDraftState)}
                  value={values.description}
                  onChange={handleDescriptionChange}
                  errorMessage={fieldError('description')}
                  isInvalid={isDescriptionTooLong}
                  aria-describedby={descriptionCountId}
                />
                {/* Figma에 글자 수 표시가 없어 Field의 도움말과 같은 caption으로 칸 아래 오른쪽에 둔다. 넘으면 오류 색(ADR-068). */}
                <p
                  id={descriptionCountId}
                  className={cx(
                    'self-end text-caption',
                    isDescriptionTooLong ? 'text-err' : 'text-cap',
                  )}
                >
                  {`${descriptionCount}/${DESCRIPTION_MAX_LENGTH}자`}
                </p>
                {/* 입력하는 중 500자를 넘거나 되돌아올 때 화면 읽기 프로그램에 알린다. 문구가 바뀌는 때는 그 경계뿐이다. */}
                <p aria-live="polite" className="sr-only">
                  {isDescriptionTooLong ? `${DESCRIPTION_MAX_LENGTH}자를 넘었어요.` : ''}
                </p>
              </div>
              {/* 초안 상태 안내(Figma draft-result 193:3674·50:481·50:772). 진행·실패는 작업 상태를, 검사·확인은 채운 초안의 결과를 따른다. */}
              {isIntroDraftRunning && (
                <div role="status">
                  <Notice>{INTRO_DRAFT_RUNNING_NOTICE}</Notice>
                </div>
              )}
              {introDraftState.status === 'failed' && (
                <Notice tone="error">
                  {INTRO_DRAFT_FAILED_NOTICE}
                  {/* 데스크톱(Figma 50:772)은 서버 문구·실행 ID를 에이전트 카드에 보인다. 카드가 없는 모바일(53:1312)에서만 안내 상자에 넣는다. */}
                  <span className="xl:hidden">{introDraftFailedDetail(introDraftState.error)}</span>
                </Notice>
              )}
              {introDraftResult && (
                <>
                  {introDraftResult.productCheck.result === 'pass' ? (
                    <Notice tone="success">{introDraftPassedText(introDraftResult.traceId)}</Notice>
                  ) : (
                    <Notice tone="warn">
                      {introDraftFailedCheckText(
                        introDraftResult.productCheck.hits,
                        introDraftResult.traceId,
                      )}
                    </Notice>
                  )}
                  {introDraftResult.unknownNumbers.length > 0 && (
                    <Notice tone="warn">
                      {introDraftUnknownNumbersText(introDraftResult.unknownNumbers)}
                    </Notice>
                  )}
                </>
              )}
            </section>

            {/*
              대표 이미지. Figma "SCR-019 … 대표 이미지 AI 생성" 프레임(ROC-306)이 기준이다. 옛 탭 칩(이미지 업로드 / AI 이미지 생성 (예시))은
              "사진 올리기"·"✧ AI로 만들기" 버튼 두 개로 바뀌었고, 끌어 놓기 상자는 그대로 둔다. 결과 카드·진행 표시는 상자 자리를 대신한다.
            */}
            <section
              aria-labelledby={imageHeadingId}
              className="flex flex-col gap-3 max-xl:rounded-md max-xl:border max-xl:border-line max-xl:bg-surface max-xl:p-4 xl:gap-2"
            >
              <h2 id={imageHeadingId} className="text-panel text-fg xl:text-body-sm-strong">
                대표 이미지<span aria-hidden="true"> *</span>
              </h2>
              <ProductImageField
                id={imageFieldId}
                state={image}
                selectionError={imageSelectionError}
                requiredMessage={imageRequiredMessage}
                selectionAttempt={imageSelectionAttempt}
                onFile={handleImageFile}
                onRemove={handleRemoveImage}
                onRetry={onRetryImageUpload}
                isBoxHidden={isImageBoxHidden}
                ref={imageFieldRef}
                generator={
                  isImageGenerationShown ? (
                    <ImageGenerationControls
                      state={imageGeneration.state}
                      signature={imageSignature}
                      openPicker={() => imageFieldRef.current?.openPicker()}
                      onGenerate={handleGenerateImage}
                      onApply={handleApplyGeneratedImage}
                      applyButtonId={imageFieldId}
                    />
                  ) : undefined
                }
              />
            </section>

            {/*
              모바일은 미리보기 카드(오른쪽 열) 다음에 버튼이 온다(53:1433). form이 contents라 order로 순서를 바꾼다.
              DOM 순서는 데스크톱 보이는 순서(입력 카드 안 입력칸 → 버튼, 그다음 오른쪽 미리보기)다. 미리보기에는 포커스를 받는 요소가 없어
              모바일에서도 Tab 순서는 보이는 순서와 같고, 화면 읽기 프로그램만 모바일에서 버튼 → 미리보기 순으로 읽는다(ROC-273).
              버튼을 미리보기 뒤로 옮기면 데스크톱에서 버튼이 입력 카드 밖으로 나가므로 모양(Figma)을 지키려고 옮기지 않았다.
            */}
            {resubmit ? (
              <div className="flex gap-2 max-xl:order-1">
                <Link
                  to={resubmit.cancelTo}
                  className={buttonClassName({ className: 'min-w-0 flex-1' })}
                >
                  취소
                </Link>
                <Button
                  id={previewButtonId}
                  type="submit"
                  variant="point"
                  className="min-w-0 flex-1"
                  aria-disabled={isBusy || isDescriptionTooLong}
                  aria-describedby={isDescriptionTooLong ? descriptionLimitHintId : undefined}
                  aria-busy={isBusy || undefined}
                >
                  {isSaving ? '저장하는 중…' : isSubmitting ? '재요청하는 중…' : '수정하고 재요청'}
                </Button>
                {isDescriptionTooLong && (
                  <span id={descriptionLimitHintId} className="sr-only">
                    {DESCRIPTION_LIMIT_BLOCK_HINT_RESUBMIT}
                  </span>
                )}
              </div>
            ) : (
              <div className="flex gap-2 max-xl:order-1">
                {/* 임시 저장은 서버에 두지 않고 브라우저에만 둔다(ADR-005). */}
                <Button
                  className="min-w-0 flex-1"
                  aria-disabled={isDescriptionTooLong}
                  aria-describedby={isDescriptionTooLong ? descriptionLimitHintId : undefined}
                  onClick={handleSaveDraft}
                >
                  임시 저장
                </Button>
                <Button
                  id={previewButtonId}
                  type="submit"
                  variant="point"
                  className="min-w-0 flex-1"
                  aria-disabled={isFormEmpty || isSaving || isDescriptionTooLong}
                  aria-describedby={
                    isDescriptionTooLong
                      ? descriptionLimitHintId
                      : isFormEmpty
                        ? previewHintId
                        : undefined
                  }
                  aria-busy={isSaving || undefined}
                >
                  {isSaving ? (
                    <span>저장하는 중…</span>
                  ) : (
                    <span>
                      최종 미리보기<span aria-hidden="true"> →</span>
                    </span>
                  )}
                </Button>
                {/* 입력 전에는 Figma대로 막아 두되(aria-disabled라 포커스는 받는다) 이유를 버튼 설명으로 알린다. 보이는 문구는 늘리지 않는다. */}
                {isFormEmpty && (
                  <span id={previewHintId} className="sr-only">
                    상품 정보를 하나라도 입력하면 최종 미리보기로 넘어갈 수 있어요.
                  </span>
                )}
                {/* 500자를 넘으면 임시 저장·최종 미리보기가 함께 막혀 같은 이유를 두 버튼이 나눠 쓴다(ADR-068). */}
                {isDescriptionTooLong && (
                  <span id={descriptionLimitHintId} className="sr-only">
                    {DESCRIPTION_LIMIT_BLOCK_HINT}
                  </span>
                )}
              </div>
            )}
          </form>

          <div className="flex flex-col gap-4 xl:w-110 xl:shrink-0">
            <ProductDraftPreview
              imageUrl={imagePreviewUrl(image)}
              topCategoryName={topCategory?.name}
              midCategoryName={midCategoryName}
              subCategoryName={subCategoryName}
              name={values.name}
              price={parsePrice(values.price)}
              unitLabel={values.unitLabel}
              description={values.description}
              keywords={parseKeywords(values.keywords)}
              isEmpty={isFormEmpty}
            />
            <IntroDraftPanel
              state={introDraftState}
              onRetry={() => void handleRequestIntroDraft()}
            />
            {aside}
          </div>
        </div>
      )}
      <ConfirmModal
        open={pendingIntroDraft !== undefined}
        title={INTRO_DRAFT_REPLACE_TITLE}
        description={INTRO_DRAFT_REPLACE_DESCRIPTION}
        confirmLabel={INTRO_DRAFT_REPLACE_CONFIRM}
        cancelLabel={INTRO_DRAFT_REPLACE_CANCEL}
        onConfirm={handleConfirmReplaceDescription}
        onCancel={() => setPendingIntroDraft(undefined)}
      />
    </main>
  );
}
