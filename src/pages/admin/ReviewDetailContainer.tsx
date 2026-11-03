import { useNavigate, useParams } from 'react-router';
import { ROUTES } from '../../routes/paths';
import { ReviewDetailPage } from './ReviewDetailPage';
import type { ReviewListLocationState } from './ReviewListContainer';
import { toPriceReferenceState } from '../biz/priceReferenceText';
import {
  MOCK_REVIEW_CATEGORY_PATHS,
  MOCK_REVIEW_DETAILS,
  MOCK_REVIEW_PRICE_STATS,
} from './reviewMocks';

/** 승인 뒤 목록 알림. Figma 201:807 문구 모양을 따르되 따옴표 안은 상품명이다. */
function approvedToast(productName: string): string {
  return `‘${productName}’ 진열을 승인했어요 · 장보기에 바로 보여요`;
}

/** 반려 뒤 목록 알림. Figma에 없어 승인 알림과 같은 모양으로 정했다. */
function rejectedToast(productName: string): string {
  return `‘${productName}’ 진열 요청을 반려했어요 · 기업 화면에 사유가 보여요`;
}

/**
 * SCR-026 진열 요청 상세 연결(ROC-50). API를 부르지 않고 목데이터로 그린다.
 * ROC-51에서 GET …/{productReviewId}, POST …/approve·reject로 바꾼다(404 NOT_FOUND, 409 REVIEW_ALREADY_DECIDED 처리 포함).
 * 목에서는 승인·반려가 저장되지 않아 목록으로 돌아가면 상태가 그대로다.
 * 테스트 가격의 가격 참고는 수정본 소분류의 price-stats 목으로 그린다(ROC-183). 실제 조회는 ROC-51에서 붙인다.
 */
export function ReviewDetailContainer() {
  const { requestId } = useParams();
  const navigate = useNavigate();
  const detail = MOCK_REVIEW_DETAILS.find((item) => item.id === requestId);

  function backToList(toast: string) {
    const state: ReviewListLocationState = { toast };
    void navigate(ROUTES.adminHome.path, { state });
  }

  if (!detail) {
    return <ReviewDetailPage isNotFound onApprove={() => {}} onReject={() => {}} />;
  }

  return (
    <ReviewDetailPage
      key={detail.id}
      detail={detail}
      categoryPath={MOCK_REVIEW_CATEGORY_PATHS[detail.revision.categoryId] ?? ''}
      priceReference={toPriceReferenceState(MOCK_REVIEW_PRICE_STATS[detail.revision.categoryId])}
      onApprove={() => backToList(approvedToast(detail.revision.name))}
      onReject={() => backToList(rejectedToast(detail.revision.name))}
    />
  );
}
