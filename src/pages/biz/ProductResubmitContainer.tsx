import { useQuery } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { uploadProductImage } from '../../api/productImages';
import { toLoadError } from '../../components/shop/loadError';
import { type LoadError, LoadErrorNotice } from '../../components/shop/LoadErrorNotice';
import { buttonClassName, Notice, Skeleton, SkeletonGroup } from '../../components/ui';
import { ROUTES } from '../../routes/paths';
import type { ProductDraftDetail } from './companyProductTypes';
import { mockProductResubmitSource, type ProductResubmitSource } from './productResubmitMockSource';
import { toPriceReferenceState } from './priceReferenceText';
import { MOCK_CATEGORIES, MOCK_PRICE_STATS } from './productCreateMocks';
import type {
  PriceReferenceState,
  ProductDraftInput,
  ProductImageState,
} from './productCreateTypes';
import {
  type PreviewSaveOutcome,
  ProductCreatePage,
  type SubmitOutcome,
} from './ProductCreatePage';
import { toSaveFailure } from './productDraftErrors';
import { toResubmitValues } from './productResubmit';
import { toSubmitFailure } from './productSubmitErrors';
import { useProductImageUpload } from './useProductImageUpload';

const SCREEN_ID = 'SCR-022';
const NOT_FOUND_MESSAGE = '등록 건을 찾을 수 없어요. 기업 관리자 페이지에서 다시 골라 주세요.';
const NOT_REJECTED_MESSAGE =
  '반려된 상품만 수정·재요청할 수 있어요. 진열 중인 상품의 내용은 고칠 수 없어요.';
const LOAD_ERROR_MESSAGE = '등록 건을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';

/**
 * 연동 전 대표 이미지. 상세 응답에는 이미지 id만 있고 주소가 없다(심사 상세와 달리). 주소는 비워 두고 틀(바탕)만 보인다.
 * 연동(ROC-48)에서 이미지 주소를 얻는 방법을 정한다.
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
        className="self-start rounded-xs text-caption text-sub hover:text-fg xl:text-body-sm"
      >
        <span aria-hidden="true">← </span>기업 관리자 페이지
      </Link>
      <h1 className="text-h2 text-fg xl:text-h1">{ROUTES.bizProductEdit.screenName}</h1>
      {children}
    </main>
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
  source,
}: {
  detail: ProductDraftDetail & {
    latestRevision: NonNullable<ProductDraftDetail['latestRevision']>;
  };
  source: ProductResubmitSource;
}) {
  const navigate = useNavigate();
  const categories = MOCK_CATEGORIES.items;
  const [initialValues] = useState(() => toResubmitValues(detail.latestRevision, categories));
  const [subCategoryId, setSubCategoryId] = useState<number | null>(
    initialValues.subCategoryId ? Number(initialValues.subCategoryId) : null,
  );
  // 대표 이미지를 바꾸면 실제 업로드 API(POST /product-images, ROC-44)로 올린다. 이전 이미지로 시작한다.
  const image = useProductImageUpload(uploadProductImage, existingImageOf(detail));
  // 고른 소분류의 가격 참고. 연동 전에는 목 통계를 쓴다.
  const priceReference: PriceReferenceState =
    subCategoryId === null
      ? { status: 'idle' }
      : MOCK_PRICE_STATS[subCategoryId]
        ? toPriceReferenceState(MOCK_PRICE_STATS[subCategoryId])
        : { status: 'not-found' };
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
      onSubCategoryChange={setSubCategoryId}
      onRequestPreview={handleRequestPreview}
      onSubmit={handleSubmit}
      image={image.state}
      onSelectImage={(file) => void image.select(file)}
      onRemoveImage={image.remove}
      onRetryImageUpload={() => void image.retry()}
    />
  );
}

export interface ProductResubmitContainerProps {
  /** 등록 건 조회·수정본 저장·진열 요청. 기본은 목(ROC-47). ROC-48에서 실제 API로 바꾼다. */
  source?: ProductResubmitSource;
}

/**
 * 반려 상품 재요청(SCR-022, /biz/products/:productDraftId/edit) 연결. 데이터는 아직 목이다(ROC-47, 연동 ROC-48).
 * 반려된 등록 건만 고칠 수 있다. 진열 중·승인 대기 건은 고치지 않고 안내만 보인다(BR-018, REVIEW_ALREADY_PENDING).
 * "수정하고 재요청": 새 수정본을 저장한 뒤 진열 요청을 보낸다(반려된 수정본 그대로는 서버가 409 CONFLICT로 거부한다).
 * 분류 목록·가격 참고도 목이다(MOCK_CATEGORIES). 연동에서 GET /categories로 바꾼다.
 */
export function ProductResubmitContainer({
  source = mockProductResubmitSource,
}: ProductResubmitContainerProps) {
  const { productDraftId = '' } = useParams();
  const query = useQuery({
    queryKey: ['product-draft', 'mock', productDraftId],
    queryFn: () => source.loadDetail(productDraftId),
    // 목은 화면에 들어올 때마다 새로 받는다.
    gcTime: 0,
  });

  if (query.isPending) {
    return (
      <ScreenShell>
        <SkeletonGroup label="등록 건을 불러오는 중" className="flex flex-col gap-3">
          <Skeleton className="h-4 w-60" />
          <Skeleton className="h-60 w-full" />
        </SkeletonGroup>
      </ScreenShell>
    );
  }
  if (query.isError) {
    return (
      <Unavailable
        message={LOAD_ERROR_MESSAGE}
        error={toLoadError(query.error) ?? {}}
        onRetry={() => void query.refetch()}
      />
    );
  }
  const detail = query.data;
  if (!detail) return <Unavailable message={NOT_FOUND_MESSAGE} />;
  if (detail.status !== 'rejected' || !detail.latestRevision) {
    return <Unavailable message={NOT_REJECTED_MESSAGE} />;
  }
  return (
    <ResubmitForm
      key={detail.id}
      detail={{ ...detail, latestRevision: detail.latestRevision }}
      source={source}
    />
  );
}
