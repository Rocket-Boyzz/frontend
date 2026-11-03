import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router';
import { type ApiError, toApiError } from '../../api/apiError';
import { getCategories } from '../../api/categories';
import {
  approveProductReview,
  getProductReview,
  isProductReviewId,
  REASON_FIELD,
  REASON_REQUIRED_CODE,
  rejectProductReview,
  REVIEW_ALREADY_DECIDED_CODE,
  REVIEW_NOT_FOUND_CODE,
} from '../../api/productReviews';
import { toLoadError } from '../../components/shop/loadError';
import type { LoadError } from '../../components/shop/LoadErrorNotice';
import { ROUTES } from '../../routes/paths';
import { ReviewDetailPage } from './ReviewDetailPage';
import { categoryPath } from './reviewFormat';
import type { ReviewDetail } from './reviewTypes';
import type { ReviewListLocationState } from './ReviewListContainer';
import {
  CATEGORIES_QUERY_KEY,
  REVIEW_COUNTS_QUERY_KEY,
  REVIEW_LIST_QUERY_ROOT,
  reviewDetailQueryKey,
} from './reviewQueryKeys';

/** 승인 뒤 목록 알림. Figma 201:807 문구 모양을 따르되 따옴표 안은 상품명이다. */
function approvedToast(productName: string): string {
  return `‘${productName}’ 진열을 승인했어요 · 장보기에 바로 보여요`;
}

/** 반려 뒤 목록 알림. Figma에 없어 승인 알림과 같은 모양으로 정했다. */
function rejectedToast(productName: string): string {
  return `‘${productName}’ 진열 요청을 반려했어요 · 기업 화면에 사유가 보여요`;
}

/**
 * 다른 운영자가 먼저 승인·반려한 요청(409 REVIEW_ALREADY_DECIDED) 안내. Figma·문서에 문구가 없어 정했다.
 * 상세는 뒤에서 다시 불러오지만 실패할 수 있어, 문구는 '다시 불러왔다'고 단정하지 않는다.
 */
export const ALREADY_DECIDED_MESSAGE = '다른 운영자가 먼저 처리한 요청이에요.';

/** 분류 목록은 운영 중 거의 바뀌지 않아 상세를 오갈 때마다 다시 받지 않는다. */
const CATEGORIES_STALE_TIME_MS = 10 * 60 * 1000;

type Decision = { kind: 'approve' } | { kind: 'reject'; reason: string };

interface DecisionFeedback {
  decisionError?: LoadError;
  reasonServerError?: LoadError;
}

/** 반려 사유를 서버가 거절했으면 그 문구. 사유와 관계없는 오류면 undefined. */
function reasonRejection(error: ApiError): string | undefined {
  if (error.status !== 400) return undefined;
  if (error.code === REASON_REQUIRED_CODE) return error.message;
  return error.details?.fields?.find((field) => field.field === REASON_FIELD)?.reason;
}

/**
 * 승인·반려 실패를 화면 문구로 나눈다.
 * - 사유 400(REASON_REQUIRED·INVALID_INPUT reason): 사유 입력칸
 * - 409 REVIEW_ALREADY_DECIDED: 다른 운영자가 처리했다는 안내(상세는 onError에서 다시 불러온다)
 * - 그 밖(409 CONFLICT·403·네트워크·5xx): 4xx는 서버 문구, 연결 실패·5xx는 다시 시도 문구. 버튼은 다시 눌 수 있다.
 */
function toDecisionFeedback(error: unknown): DecisionFeedback {
  if (!error) return {};
  const apiError = toApiError(error);
  const requestId = apiError.requestId ?? undefined;
  const reasonMessage = reasonRejection(apiError);
  if (reasonMessage) return { reasonServerError: { message: reasonMessage, requestId } };
  if (apiError.code === REVIEW_ALREADY_DECIDED_CODE) {
    return { decisionError: { message: ALREADY_DECIDED_MESSAGE, requestId } };
  }
  return { decisionError: toLoadError(apiError) };
}

/** 진열 요청 하나의 상세 조회·승인·반려. 요청마다 새로 시작하도록 key={productReviewId}로 그린다. */
function ReviewDetailView({ productReviewId }: { productReviewId: string }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const detailQueryKey = reviewDetailQueryKey(productReviewId);

  // 주소의 id가 uuid 형식이 아니면 요청하지 않는다(서버는 400). 다시 시도해도 같아 찾을 수 없는 요청으로 안내한다.
  const isValidId = isProductReviewId(productReviewId);
  const detailQuery = useQuery<ReviewDetail, ApiError>({
    queryKey: detailQueryKey,
    queryFn: () => getProductReview(productReviewId),
    enabled: isValidId,
  });
  const categoriesQuery = useQuery({
    queryKey: CATEGORIES_QUERY_KEY,
    queryFn: getCategories,
    staleTime: CATEGORIES_STALE_TIME_MS,
  });

  const mutation = useMutation<unknown, ApiError, Decision>({
    mutationFn: (decision) =>
      decision.kind === 'approve'
        ? approveProductReview(productReviewId)
        : rejectProductReview(productReviewId, decision.reason),
    onError: (error) => {
      // 다른 운영자가 처리했거나(409) 요청이 사라졌으면(404) 지금 상태를 다시 불러온다. 목록·건수도 바뀌었다.
      if (error.code === REVIEW_ALREADY_DECIDED_CODE || error.code === REVIEW_NOT_FOUND_CODE) {
        void queryClient.invalidateQueries({ queryKey: detailQueryKey });
        void queryClient.invalidateQueries({ queryKey: REVIEW_LIST_QUERY_ROOT });
        void queryClient.invalidateQueries({ queryKey: REVIEW_COUNTS_QUERY_KEY });
      }
    },
  });
  // 실패 객체가 같은 동안 같은 문구 객체를 넘긴다(화면이 '사유를 고치면 서버 문구 지우기'를 객체로 구분한다).
  const feedback = useMemo(() => toDecisionFeedback(mutation.error), [mutation.error]);

  const detail = detailQuery.data;
  const isNotFound = !isValidId || detailQuery.error?.code === REVIEW_NOT_FOUND_CODE;
  // 받은 상세가 없을 때만 오류 화면이다. 다시 조회가 실패해도 보던 상세를 그대로 둔다.
  const error = isNotFound || detail ? undefined : toLoadError(detailQuery.error);

  function decide(decision: Decision, toast: string) {
    mutation.mutate(decision, {
      onSuccess: () => {
        const state: ReviewListLocationState = { toast };
        void navigate(ROUTES.adminHome.path, { state });
        // 목록·건수는 기다리지 않고 뒤에서 새로 받는다(응답이 느려도 상세에 오래 머물지 않게). 목록이 아직 열리기 전이라
        // 기본(활성 쿼리만 즉시 조회)으로 두면 '오래된 것'으로 표시만 되고, 열리는 목록이 활성 쿼리로 다시 조회한다.
        // 다른 상태 필터의 캐시까지 미리 받지 않는다. 실패해도(오프라인 등) invalidateQueries는 던지지 않는다.
        void queryClient.invalidateQueries({ queryKey: REVIEW_LIST_QUERY_ROOT });
        void queryClient.invalidateQueries({ queryKey: REVIEW_COUNTS_QUERY_KEY });
        // 다시 들어왔을 때 처리 전 상세(대기 중)를 잠깐 보이지 않게 캐시를 지운다.
        queryClient.removeQueries({ queryKey: detailQueryKey });
      },
    });
  }

  return (
    <ReviewDetailPage
      detail={detail}
      categoryPath={
        detail ? categoryPath(categoriesQuery.data?.items, detail.revision.categoryId) : ''
      }
      isLoading={isValidId && detailQuery.isPending}
      isNotFound={isNotFound}
      error={error}
      onRetry={() => void detailQuery.refetch()}
      onApprove={() => {
        if (detail) decide({ kind: 'approve' }, approvedToast(detail.revision.name));
      }}
      onReject={(reason) => {
        if (detail) decide({ kind: 'reject', reason }, rejectedToast(detail.revision.name));
      }}
      isSubmitting={mutation.isPending}
      decisionError={feedback.decisionError}
      reasonServerError={feedback.reasonServerError}
    />
  );
}

/**
 * SCR-026 진열 요청 상세 연동(ROC-51). GET /operator/product-reviews/{id}를 불러오고 승인·반려를 보낸다.
 * 분류 경로는 GET /categories 목록에서 만든다. 성공하면 바로 목록으로 돌아가 알림을 띄우고, 목록·건수는 뒤에서 다시 받는다.
 * 404 NOT_FOUND와 uuid가 아닌 id는 찾을 수 없음 화면이다.
 *
 * 테스트 가격의 가격 참고(price-stats, ROC-183)는 보류했다. backend price-stats는 기업만 부를 수 있어(운영자 403)
 * 운영자 화면에서 조회할 수 없고, 값이 100g(ml)당 가격이라 테스트 가격(낱개)과 그대로 비교할 수 없다.
 * 운영자 허용과 100g(ml)당 비교 문구가 정해지면 붙인다. 그 전까지 테스트 가격만 보인다.
 */
export function ReviewDetailContainer() {
  const { requestId = '' } = useParams();
  return <ReviewDetailView key={requestId} productReviewId={requestId} />;
}
