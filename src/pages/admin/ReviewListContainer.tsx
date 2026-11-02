import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { MOCK_REVIEW_COUNTS, MOCK_REVIEW_LIST } from './reviewMocks';
import { ReviewListPage, type ReviewStatusFilter } from './ReviewListPage';

/** 상세에서 승인·반려하고 돌아올 때 넘기는 라우터 상태. */
export interface ReviewListLocationState {
  toast?: string;
}

function readToast(state: unknown): string | undefined {
  if (typeof state !== 'object' || state === null || !('toast' in state)) return undefined;
  return typeof state.toast === 'string' ? state.toast : undefined;
}

/**
 * SCR-025 진열 요청 목록 연결(ROC-50). API를 부르지 않고 목데이터로 그린다.
 * ROC-51에서 GET /operator/product-reviews(status·cursor)와 건수 API(BE ROC-176)로 바꾼다.
 */
export function ReviewListContainer() {
  const [statusFilter, setStatusFilter] = useState<ReviewStatusFilter>('all');
  const location = useLocation();
  const navigate = useNavigate();
  const toastMessage = readToast(location.state);

  const items =
    statusFilter === 'all'
      ? MOCK_REVIEW_LIST
      : MOCK_REVIEW_LIST.filter((item) => item.status === statusFilter);

  function handleToastClose() {
    // 새로 고침·뒤로 가기 때 알림이 다시 뜨지 않게 라우터 상태를 비운다.
    void navigate(location.pathname, { replace: true, state: null });
  }

  return (
    <ReviewListPage
      counts={MOCK_REVIEW_COUNTS}
      items={items}
      statusFilter={statusFilter}
      onStatusFilterChange={setStatusFilter}
      toastMessage={toastMessage}
      onToastClose={handleToastClose}
    />
  );
}
