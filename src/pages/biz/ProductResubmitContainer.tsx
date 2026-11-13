import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { toApiError } from '../../api/apiError';
import {
  CATEGORIES_QUERY_KEY,
  CATEGORIES_STALE_TIME_MS,
  getCategories,
} from '../../api/categories';
import { imageGenerationApi } from '../../api/imageGenerations';
import { introDraftApi } from '../../api/introDrafts';
import { uploadProductImage } from '../../api/productImages';
import { toLoadError } from '../../components/shop/loadError';
import { type LoadError, LoadErrorNotice } from '../../components/shop/LoadErrorNotice';
import { buttonClassName, Icon, Notice, Skeleton, SkeletonGroup } from '../../components/ui';
import { ROUTES } from '../../routes/paths';
import { createUuidV4 } from '../../utils/uuid';
import { invalidateCompanyProductLists, productDraftQueryKey } from './companyProductQueries';
import type { ProductDraftDetail } from './companyProductTypes';
import type { CategoryItem, ProductDraftInput, ProductImageState } from './productCreateTypes';
import {
  type PreviewSaveOutcome,
  ProductCreatePage,
  type SubmitOutcome,
} from './ProductCreatePage';
import { toSaveFailure } from './productDraftErrors';
import { toResubmitValues } from './productResubmit';
import {
  createApiProductResubmitSource,
  type ProductResubmitSource,
} from './productResubmitSource';
import { toSubmitFailure } from './productSubmitErrors';
import { usePriceReference } from './usePriceReference';
import { useImageGeneration } from './useImageGeneration';
import { useProductImageUpload } from './useProductImageUpload';

const SCREEN_ID = 'SCR-022';
const NOT_FOUND_MESSAGE = '등록 건을 찾을 수 없어요. 기업 관리자 페이지에서 다시 골라 주세요.';
const NOT_REJECTED_MESSAGE =
  '반려된 상품만 수정·재요청할 수 있어요. 진열 중인 상품의 내용은 고칠 수 없어요.';
const LOAD_ERROR_MESSAGE = '등록 건을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';
const CATEGORIES_ERROR_MESSAGE = '분류를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';

/**
 * 이전에 올린 대표 이미지. 상세 응답에는 이미지 id만 있고 주소가 없다(심사 상세와 달리). 주소는 비워 두고 틀(바탕)만 보인다.
 * 이미지 주소를 얻는 방법은 문서에 없어 정하지 않았다(대표 이미지를 바꾸면 새로 올린 이미지가 보인다).
 */
function existingImageOf(detail: ProductDraftDetail): ProductImageState {
  const imageId = detail.latestRevision?.mainProductImageId;
  if (!imageId) return { status: 'empty' };
  return {
    status: 'uploaded',
    selected: { name: '이전에 올린 대표 이미지', byteSize: 0 },
    image: {
      id: imageId,
      imageType: 'upload',
      mimeType: 'image/png',
      byteSize: 0,
      url: '',
      createdAt: detail.latestRevision?.createdAt ?? detail.updatedAt,
    },
  };
}

/** 재요청 불러오기 안내(Figma 195:3732 모바일). */
function loadedNotice(categoryPath: string): string {
  return `반려 전 입력한 내용을 불러왔어요${categoryPath ? ` · 분류 ${categoryPath}` : ''}. 고친 부분만 다시 검토돼요.`;
}

function ScreenShell({ children }: { children: ReactNode }) {
  return (
    <main
      data-screen-id={SCREEN_ID}
      className="mx-auto flex w-full max-w-360 flex-col gap-4 px-4 pt-5 pb-6 xl:gap-5 xl:px-36 xl:pt-8 xl:pb-12"
    >
      <Link
        to={ROUTES.bizAdmin.path}
        className="inline-flex items-center gap-1 self-start rounded-xs text-caption text-sub hover:text-fg xl:text-body-sm"
      >
        <Icon name="back" size={16} />
        기업 관리자 페이지
      </Link>
      <h1 className="text-h2 text-fg xl:text-h1">{ROUTES.bizProductEdit.screenName}</h1>
      {children}
    </main>
  );
}

/** 4xx 업무 오류(다른 기업의 등록 건 403 등)는 다시 보내도 같아 다시 시도 버튼을 두지 않는다. */
function isBusinessError(error: unknown): boolean {
  const { status } = toApiError(error);
  return status !== null && status >= 400 && status < 500;
}

function LoadingShell({ label }: { label: string }) {
  return (
    <ScreenShell>
      <SkeletonGroup label={label} className="flex flex-col gap-3">
        <Skeleton className="h-4 w-60" />
        <Skeleton className="h-60 w-full" />
      </SkeletonGroup>
    </ScreenShell>
  );
}

function Unavailable({
  message,
  error,
  onRetry,
}: {
  message: string;
  error?: LoadError;
  onRetry?: () => void;
}) {
  return (
    <ScreenShell>
      {error ? (
        <LoadErrorNotice
          error={{ ...error, message: error.message || message }}
          onRetry={onRetry}
        />
      ) : (
        <Notice>{message}</Notice>
      )}
      <Link to={ROUTES.bizAdmin.path} className={buttonClassName({ className: 'self-start' })}>
        기업 관리자 페이지로
      </Link>
    </ScreenShell>
  );
}

function ResubmitForm({
  detail,
  categories,
  source,
}: {
  detail: ProductDraftDetail & {
    latestRevision: NonNullable<ProductDraftDetail['latestRevision']>;
  };
  categories: readonly CategoryItem[];
  source: ProductResubmitSource;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [initialValues] = useState(() => toResubmitValues(detail.latestRevision, categories));
  const [subCategoryId, setSubCategoryId] = useState<number | null>(
    initialValues.subCategoryId ? Number(initialValues.subCategoryId) : null,
  );
  // 대표 이미지를 바꾸면 실제 업로드 API(POST /product-images, ROC-44)로 올린다. 이전 이미지로 시작한다.
  const image = useProductImageUpload(uploadProductImage, existingImageOf(detail));
  // 대표 이미지 AI 생성(ROC-306)의 그룹 id. 이 수정·재요청 화면을 여는 한 번에 하나다.
  const [generationGroupId] = useState(createUuidV4);
  const imageGeneration = useImageGeneration(imageGenerationApi);
  // 고른 소분류의 가격 참고(GET /categories/{id}/price-stats).
  const { priceReference, retry: retryPriceReference } = usePriceReference(subCategoryId);
  const midName = categories.find((item) => String(item.id) === initialValues.midCategoryId)?.name;
  const subName = categories.find((item) => String(item.id) === initialValues.subCategoryId)?.name;
  const latestReview = detail.reviews[0];

  /** 새 수정본을 저장한다. 저장하면 이전 진열 요청 키를 버려, 재요청은 새 키로 나간다. */
  async function handleRequestPreview(draft: ProductDraftInput): Promise<PreviewSaveOutcome> {
    try {
      const saved = await source.saveRevision(detail.id, draft);
      source.resetSubmitKey(detail.id);
      return { status: 'saved', productCheck: saved.productCheck };
    } catch (error) {
      return { status: 'failed', failure: toSaveFailure(error) };
    }
  }

  async function handleSubmit(): Promise<SubmitOutcome> {
    try {
      await source.submit(detail.id);
      // 승인 대기로 바뀌었다. 기업 관리자 페이지 목록을 다시 받게 한다(이 화면의 등록 건 조회는 떠나면 버려진다).
      void invalidateCompanyProductLists(queryClient);
      return { status: 'submitted' };
    } catch (error) {
      return { status: 'failed', failure: toSubmitFailure(error) };
    }
  }

  return (
    <ProductCreatePage
      resubmit={{
        rejectionReason: latestReview?.reason ?? null,
        rejectedAt: latestReview?.reviewedAt ?? null,
        cancelTo: ROUTES.bizAdmin.path,
        onNewProduct: () => navigate(ROUTES.bizCreate.path),
      }}
      routeNotice={loadedNotice([midName, subName].filter(Boolean).join(' > '))}
      initialValues={initialValues}
      categories={categories}
      priceReference={priceReference}
      onRetryPriceReference={retryPriceReference}
      onSubCategoryChange={setSubCategoryId}
      onRequestPreview={handleRequestPreview}
      onSubmit={handleSubmit}
      image={image.state}
      onSelectImage={(file) => void image.select(file)}
      onRemoveImage={image.remove}
      onRetryImageUpload={() => void image.retry()}
      introDraftApi={introDraftApi}
      imageGeneration={imageGeneration}
      generationGroupId={generationGroupId}
      onApplyGeneratedImage={image.applyGenerated}
    />
  );
}

export interface ProductResubmitContainerProps {
  /** 등록 건 조회·수정본 저장·진열 요청. 기본은 실제 API(productResubmitSource.ts)다. 테스트·미리보기만 바꿔 넣는다. */
  source?: ProductResubmitSource;
}

/**
 * 반려 상품 재요청(SCR-022, /biz/products/:productDraftId/edit) 연결(ROC-47 화면, ROC-48 연동).
 * 반려된 등록 건만 고칠 수 있다. 진열 중·승인 대기 건은 고치지 않고 안내만 보인다(BR-018, REVIEW_ALREADY_PENDING).
 * "수정하고 재요청": 새 수정본을 저장한 뒤 진열 요청을 보낸다(반려된 수정본 그대로는 서버가 409 CONFLICT로 거부한다).
 * 분류 목록(GET /categories)은 이전 분류를 찾는 데 필요해 받은 뒤에 입력 화면을 그린다. 가격 참고는 GET /categories/{id}/price-stats다.
 * 진열 요청 Idempotency-Key는 화면마다 하나인 출처가 정한다(frontend ADR 2026-11-04-product-submit-idempotency-key).
 */
export function ProductResubmitContainer({ source }: ProductResubmitContainerProps) {
  const { productDraftId = '' } = useParams();
  const [apiSource] = useState(createApiProductResubmitSource);
  const activeSource = source ?? apiSource;
  const query = useQuery({
    queryKey: productDraftQueryKey(productDraftId),
    queryFn: ({ signal }) => activeSource.loadDetail(productDraftId, signal),
    // 등록 건 상태는 바뀌므로 화면에 들어올 때마다 새로 받고(gcTime 0: 떠나면 버린다), 보는 동안에는 자동으로 다시 받지 않는다.
    // 재요청이 접수돼 승인 대기가 된 뒤 창 초점·네트워크 재연결로 다시 받으면 완료 카드가 "반려된 상품만…" 안내로 바뀐다.
    gcTime: 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const categoriesQuery = useQuery({
    queryKey: CATEGORIES_QUERY_KEY,
    queryFn: getCategories,
    staleTime: CATEGORIES_STALE_TIME_MS,
  });

  if (query.isPending) return <LoadingShell label="등록 건을 불러오는 중" />;
  if (query.isError) {
    return (
      <Unavailable
        message={LOAD_ERROR_MESSAGE}
        error={toLoadError(query.error) ?? {}}
        onRetry={isBusinessError(query.error) ? undefined : () => void query.refetch()}
      />
    );
  }
  const detail = query.data;
  if (!detail) return <Unavailable message={NOT_FOUND_MESSAGE} />;
  if (detail.status !== 'rejected' || !detail.latestRevision) {
    return <Unavailable message={NOT_REJECTED_MESSAGE} />;
  }
  if (categoriesQuery.isPending) return <LoadingShell label="분류를 불러오는 중" />;
  if (categoriesQuery.isError) {
    return (
      <Unavailable
        message={CATEGORIES_ERROR_MESSAGE}
        error={toLoadError(categoriesQuery.error) ?? {}}
        onRetry={() => void categoriesQuery.refetch()}
      />
    );
  }
  return (
    <ResubmitForm
      key={detail.id}
      detail={{ ...detail, latestRevision: detail.latestRevision }}
      categories={categoriesQuery.data.items}
      source={activeSource}
    />
  );
}
