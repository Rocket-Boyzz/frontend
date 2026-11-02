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
  Notice,
  SelectField,
  TabChip,
  TextareaField,
  TextField,
} from '../../components/ui';
import { cx, FOCUS_RING } from '../../components/ui/classNames';
import { ROUTES } from '../../routes/paths';
import stepCheckIcon from '../../assets/checkout/step-check.svg';
import type { ContentHit, ProductCheck } from '../../api/productCheck';
import { formatPrice } from '../../components/shop/formatPrice';
import { PriceReference } from './PriceReference';
import { ProductFinalReview } from './ProductFinalReview';
import { ProductSubmitComplete } from './ProductSubmitComplete';
import { ProductDraftPreview } from './ProductDraftPreview';
import { ProductImageField } from './ProductImageField';
import {
  IMAGE_MISSING_MESSAGE,
  IMAGE_UPLOADING_MESSAGE,
  type ImageSelectionError,
  validateImageFile,
} from './productImageRules';
import { priceStatsSummary } from './priceReferenceText';
import {
  buildErrorSummary,
  EMPTY_PRODUCT_CREATE_VALUES,
  type ImageIssue,
  parseKeywords,
  parsePrice,
  forbiddenWordMessage,
  isProductCreateEmpty,
  PRODUCT_CREATE_FIELD_ORDER,
  type ProductCreateErrors,
  type ProductCreateValues,
  toProductDraftInput,
  validateProductCreate,
} from './productCreateForm';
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

/** 대분류는 '가공식품' 하나로 고정한다(Figma 중분류 보조 설명). */
const FIXED_TOP_CATEGORY_NAME = '가공식품';
const CATEGORY_LOAD_ERROR = '분류 목록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';

/** 단계 표시(Figma Step 29:67). 바로 만들기 경로는 1단계가 현재다(193:3450). */
const STEPS = ['2차 · 상품 정보 입력', '최종 미리보기', '완료'] as const;
/** 이 화면의 단계. edit = SCR-019 상품 정보 입력, final = SCR-020 최종 미리보기·기업 확인. */
export type ProductCreateStep = 'edit' | 'final' | 'complete';
const STEP_INDEX: Record<ProductCreateStep, number> = { edit: 0, final: 1, complete: 2 };

const EMPTY_IMAGE: ProductImageState = { status: 'empty' };

/**
 * forbiddenHits(SCR-019 금지어 목 상태)를 backend productCheck 모양으로 바꾼다. 걸린 단어가 없으면 통과.
 * start·end는 해당 칸 값에서 찾은 위치다(못 찾으면 0). 실제 결과는 수정본 저장(ROC-46)에서 받는다.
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

/** 서버에 올라간 이미지만 유효하다. 없거나 실패면 missing, 올리는 중이면 uploading. */
function imageIssueOf(image: ProductImageState): ImageIssue | undefined {
  if (image.status === 'uploaded') return undefined;
  return image.status === 'uploading' ? 'uploading' : 'missing';
}

/** 미리보기에 쓸 이미지 주소. 업로드 중에도 고른 파일을 바로 보여 준다. */
function imagePreviewUrl(image: ProductImageState): string | undefined {
  if (image.status === 'uploading') return image.selected.previewUrl;
  if (image.status === 'uploaded') return image.selected.previewUrl ?? image.image.url;
  return undefined;
}

export interface ProductCreatePageProps {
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
  /** 서버 금지어 검사 결과(ROC-44 연동). 해당 칸에 표시한다. */
  forbiddenHits?: readonly ForbiddenHit[];
  /** 최종 미리보기. 필수값·형식 검사를 통과했을 때만 부른다(다음 단계 연결은 후속 작업). */
  onRequestPreview?: (draft: ProductDraftInput) => void;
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
  /** SCR-020 "확정 및 진열 요청". 검사 통과·확인 동의일 때만 부른다. 실제 요청(POST …/submit)은 ROC-49. */
  onSubmit?: (draft: ProductDraftInput) => Promise<void> | void;
  /**
   * 최신 수정본 문구 검사 결과. 없으면 forbiddenHits(목 상태)에서 만든다: 걸린 표현이 없으면 통과.
   * 실제 결과는 수정본 저장(ROC-46) 응답으로 받는다.
   */
  productCheck?: ProductCheck | null;
  /** 상태 미리보기용 처음 단계와 SCR-020 확인 동의. */
  initialStep?: ProductCreateStep;
  initialIsAgreed?: boolean;
  /** 실시간 미리보기 아래 자리(데스크톱 오른쪽 열). 설명 초안 에이전트(ROC-42)가 들어갈 자리. */
  aside?: ReactNode;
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

/** 시작 방식 탭. 1차(아이디어 사전 분석) 흐름은 ROC-41에서 연결한다. 모바일 프레임(53:1312)에는 없다. */
function RouteTabs() {
  return (
    <div role="group" aria-label="시작 방식" className="hidden gap-2 xl:flex">
      <TabChip selected={false}>1차 · 아이디어 사전 분석</TabChip>
      <TabChip selected>2차 · 상품 페이지 바로 만들기</TabChip>
    </div>
  );
}

/**
 * 단계 표시. 데스크톱은 세 단계를 같은 너비로, 모바일은 현재 단계만 "1/3 · " 앞말과 함께 보인다(53:1325).
 * 끝난 단계는 Figma Step Done(51:995) 모양(ok-tint 바탕에 체크, 글자 text/caption)이다.
 */
function CreateSteps({ currentIndex, className }: { currentIndex: number; className?: string }) {
  return (
    <ol aria-label="진행 단계" className={cx('flex gap-2', className)}>
      {STEPS.map((label, index) => {
        const isCurrent = index === currentIndex;
        const isDone = index < currentIndex;
        return (
          <li
            key={label}
            aria-current={isCurrent ? 'step' : undefined}
            className={cx(
              'flex items-center gap-2 xl:min-w-0 xl:flex-1',
              !isCurrent && 'max-xl:hidden',
            )}
          >
            <span
              aria-hidden="true"
              className={cx(
                'flex size-6.5 shrink-0 items-center justify-center rounded-full text-caption',
                isCurrent
                  ? 'bg-primary text-on-primary'
                  : isDone
                    ? 'bg-ok-tint'
                    : 'bg-sunk2 text-sub',
              )}
            >
              {isDone ? <img src={stepCheckIcon} alt="" width={14} height={14} /> : index + 1}
            </span>
            <span
              className={cx(
                'whitespace-nowrap',
                isCurrent ? 'text-body-sm-strong text-fg' : 'text-body-sm text-cap',
              )}
            >
              {isCurrent && (
                <span className="xl:hidden">
                  {index + 1}/{STEPS.length} ·{' '}
                </span>
              )}
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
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
  forbiddenHits = [],
  onRequestPreview,
  initialValues,
  initialHasSubmitAttempt = false,
  image = EMPTY_IMAGE,
  onSelectImage,
  onRemoveImage,
  onRetryImageUpload,
  initialImageSelectionError,
  onSubmit,
  productCheck,
  initialStep = 'edit',
  initialIsAgreed = false,
  aside,
}: ProductCreatePageProps) {
  const [step, setStep] = useState<ProductCreateStep>(initialStep);
  // 목 문구 검사(forbiddenHits)의 검사 시각. 실제 값은 수정본 저장(ROC-46) 응답의 checkedAt이다.
  const [mockCheckedAt] = useState(() => new Date().toISOString());
  const [values, setValues] = useState<ProductCreateValues>({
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
  /*
   * 상품 정보 입력(SCR-019)으로 돌아온 뒤 포커스를 옮길 곳.
   * '← 수정'(SCR-020)은 누른 곳인 최종 미리보기 버튼, '새 상품 만들기'(SCR-021)는 첫 칸인 상품명.
   */
  const focusOnEditRef = useRef<string | null>(null);

  useEffect(() => {
    if (step !== 'edit' || !focusOnEditRef.current) return;
    document.getElementById(focusOnEditRef.current)?.focus();
    focusOnEditRef.current = null;
  }, [step]);

  function handleEdit() {
    focusOnEditRef.current = previewButtonId;
    setStep('edit');
  }

  const allCategories = categories ?? [];
  const topCategory =
    allCategories.find((item) => item.depth === 1 && item.name === FIXED_TOP_CATEGORY_NAME) ??
    allCategories.find((item) => item.depth === 1);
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
  const forbiddenByField = new Map(
    forbiddenHits.filter((hit) => hit.words.length > 0).map((hit) => [hit.field, hit.words]),
  );
  const imageIssue = hasSubmitAttempt ? imageIssueOf(image) : undefined;
  const errorSummary = buildErrorSummary({
    errors: validationErrors,
    values,
    forbiddenHits,
    imageIssue,
  });
  const imageRequiredMessage =
    imageIssue === 'uploading'
      ? IMAGE_UPLOADING_MESSAGE
      : imageIssue === 'missing'
        ? IMAGE_MISSING_MESSAGE
        : undefined;
  const isFormEmpty = isProductCreateEmpty(values) && image.status === 'empty';
  const midCategoryName = midCategories.find(
    (item) => String(item.id) === values.midCategoryId,
  )?.name;
  const subCategoryName = subCategories.find(
    (item) => String(item.id) === values.subCategoryId,
  )?.name;

  function fieldError(field: ProductCreateFieldName): string | undefined {
    if (validationErrors[field]) return validationErrors[field];
    const words = forbiddenByField.get(field);
    return words ? forbiddenWordMessage(words) : undefined;
  }

  // 가격 참고가 있으면 가격 오류 문구에 평균·범위를 함께 쓰고 아래 가격 참고 줄은 숨긴다(Figma 50:537).
  const unitLabelError = fieldError('unitLabel');
  const priceError = fieldError('price');
  const isPriceErrorWithStats = Boolean(priceError) && priceReference.status === 'ok';
  const priceErrorMessage =
    priceError && priceReference.status === 'ok'
      ? `${priceError} 가격 참고: ${priceStatsSummary(priceReference.stats)}`
      : priceError;

  function updateField(field: ProductCreateFieldName) {
    return (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      const { value } = event.target;
      setValues((previous) => ({ ...previous, [field]: value }));
    };
  }

  function handleMidCategoryChange(event: ChangeEvent<HTMLSelectElement>) {
    const midCategoryId = event.target.value;
    setValues((previous) => ({ ...previous, midCategoryId, subCategoryId: '' }));
    onSubCategoryChange?.(null);
  }

  function handleSubCategoryChange(event: ChangeEvent<HTMLSelectElement>) {
    const subCategoryId = event.target.value;
    setValues((previous) => ({ ...previous, subCategoryId }));
    onSubCategoryChange?.(subCategoryId ? Number(subCategoryId) : null);
  }

  function handleImageFile(file: File) {
    const error = validateImageFile(file);
    setImageSelectionError(error);
    setImageSelectionAttempt((attempt) => attempt + 1);
    if (!error) onSelectImage?.(file);
  }

  function handleRemoveImage() {
    setImageSelectionError(null);
    onRemoveImage?.();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
    onRequestPreview?.(draft);
    // 수정본 저장(ROC-46) 전이라 화면 단계만 바꾼다. 입력값·이미지 상태는 이 화면이 그대로 들고 있다.
    setStep('final');
  }

  // SCR-020 검사·미리보기 값. 입력값 기준으로 판정한다(ROC-174).
  const finalDraft =
    image.status === 'uploaded' ? toProductDraftInput(values, image.image.id) : null;
  const isRequiredFilled = Object.keys(validateProductCreate(values)).length === 0;
  const finalProductCheck: ProductCheck | null =
    productCheck !== undefined
      ? productCheck
      : mockProductCheck(forbiddenHits, values, mockCheckedAt);

  /*
   * 확정 및 진열 요청. 지금은 목 성공으로 바로 완료(SCR-021)로 넘어간다.
   * ROC-49가 onSubmit에서 실제 요청(POST …/submit)을 Promise로 돌려주면 성공한 뒤에만 넘어가고,
   * 실패(409 등)면 최종 미리보기에 머문다. 실패 표시는 ROC-49에서 붙인다.
   */
  function handleFinalSubmit() {
    if (!finalDraft) return;
    const result = onSubmit?.(finalDraft);
    if (!result) {
      setStep('complete');
      return;
    }
    result.then(
      () => setStep('complete'),
      (error: unknown) => {
        console.warn('[product-create] 진열 요청이 실패해 최종 미리보기에 머뭅니다.', error);
      },
    );
  }

  /*
   * 사용자 결정(ROC-43): 모바일은 Figma 우선. SCR-021 모바일(171:3525)은 완료 카드만 있어,
   * 완료 단계에서는 xl 미만에서 상단 링크·제목·단계 표시를 숨긴다. 데스크톱(171:3376)은 그대로다.
   */
  const isCompleteMobileCardOnly = step === 'complete';

  /** 새 상품 만들기: 입력·대표 이미지·검사 상태를 비우고 상품 정보 입력으로 돌아간다(바로 만들기 경로). */
  function handleNewProduct() {
    setValues(EMPTY_PRODUCT_CREATE_VALUES);
    setHasSubmitAttempt(false);
    setImageSelectionError(null);
    onRemoveImage?.();
    onSubCategoryChange?.(null);
    focusOnEditRef.current = fieldId('name');
    setStep('edit');
  }

  return (
    <main
      data-screen-id={SCREEN_ID[step]}
      className={cx(
        'mx-auto flex w-full max-w-360 flex-col gap-4 px-4 pt-5 pb-6 xl:gap-5 xl:px-36 xl:pt-8 xl:pb-12',
        // SCR-021 모바일(171:3535)은 완료 카드가 위 16px부터 시작한다.
        isCompleteMobileCardOnly && 'max-xl:pt-4',
      )}
    >
      <Link
        to={ROUTES.bizAdmin.path}
        className={cx(
          'self-start rounded-xs text-caption text-sub hover:text-fg xl:text-body-sm',
          isCompleteMobileCardOnly && 'max-xl:hidden',
          FOCUS_RING,
        )}
      >
        <span aria-hidden="true">← </span>기업 관리자 페이지
      </Link>
      <div className="flex flex-col gap-1.5">
        {/* 완료 단계 모바일은 제목을 화면에서만 숨겨 페이지 h1은 남긴다. */}
        <h1
          className={cx('text-h2 text-fg xl:text-h1', isCompleteMobileCardOnly && 'max-xl:sr-only')}
        >
          상품 생성 도우미
        </h1>
        <p className="text-body text-sub max-xl:hidden">
          한 줄 아이디어를 분석하고, 테스트할 상품 페이지까지 만들어 보세요.
        </p>
      </div>
      <RouteTabs />
      <CreateSteps
        currentIndex={STEP_INDEX[step]}
        className={isCompleteMobileCardOnly ? 'max-xl:hidden' : undefined}
      />

      {step === 'complete' ? (
        <ProductSubmitComplete
          summary={{
            imageUrl: imagePreviewUrl(image) ?? '',
            name: values.name.trim(),
            metaText: [
              ['가공식품', midCategoryName, subCategoryName].filter(Boolean).join(' > '),
              finalDraft ? formatPrice(finalDraft.price) : '',
              values.unitLabel.trim(),
            ]
              .filter(Boolean)
              .join(' · '),
          }}
          onNewProduct={handleNewProduct}
        />
      ) : step === 'final' ? (
        <ProductFinalReview
          preview={{
            imageUrl: imagePreviewUrl(image) ?? '',
            categoryPath: ['가공식품', midCategoryName, subCategoryName]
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
          onSubmit={handleFinalSubmit}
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
              상품 페이지에 들어갈 정보를 입력해 주세요
            </h2>
            {errorSummary && <Notice tone="error">{errorSummary}</Notice>}
            <Notice>
              1차 분석 없이 바로 작성합니다. 상품 정보와 테스트 가격을 직접 입력해 주세요.
            </Notice>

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
                  hint="네이버 쇼핑 분류 · 대분류 ‘가공식품’ 고정"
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
                {/* 설명 초안 만들기(소개문 초안 에이전트)는 ROC-42에서 연결한다. 지금은 자리만 둔다. */}
                <Button size="sm" className="w-full xl:w-auto">
                  <span>
                    <span aria-hidden="true">✧ </span>설명 초안 만들기
                  </span>
                </Button>
              </div>
              <TextareaField
                id={fieldId('description')}
                label="상품 상세 설명"
                isLabelHidden
                required
                placeholder="직접 쓰거나 ‘설명 초안 만들기’로 초안을 받아 보세요."
                value={values.description}
                onChange={updateField('description')}
                errorMessage={fieldError('description')}
              />
            </section>

            {/*
            대표 이미지(Figma 193:3475·53:1409). "AI 이미지 생성 (예시)"는 사용자 결정으로 숨겼고(FR-020 Should, API 없음),
            "이미지 업로드" 칩 하나만 남으면 고를 것이 없어 탭 줄을 두지 않았다(모바일 53:1409에도 탭이 없다).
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
              />
            </section>

            {/* 모바일은 미리보기 카드(오른쪽 열) 다음에 버튼이 온다(53:1433). form이 contents라 order로 순서를 바꾼다. */}
            <div className="flex gap-2 max-xl:order-1">
              {/* 임시 저장은 서버에 두지 않는다(ADR-005). 브라우저 저장은 ROC-44에서 연결한다. */}
              <Button className="min-w-0 flex-1">임시 저장</Button>
              <Button
                id={previewButtonId}
                type="submit"
                variant="point"
                className="min-w-0 flex-1"
                disabled={isFormEmpty}
              >
                <span>
                  최종 미리보기<span aria-hidden="true"> →</span>
                </span>
              </Button>
            </div>
          </form>

          <div className="flex flex-col gap-4 xl:w-110 xl:shrink-0">
            <ProductDraftPreview
              imageUrl={imagePreviewUrl(image)}
              midCategoryName={midCategoryName}
              subCategoryName={subCategoryName}
              name={values.name}
              price={parsePrice(values.price)}
              unitLabel={values.unitLabel}
              description={values.description}
              keywords={parseKeywords(values.keywords)}
              isEmpty={isFormEmpty}
            />
            {aside}
          </div>
        </div>
      )}
    </main>
  );
}
