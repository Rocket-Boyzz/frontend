import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { ApiError } from '../../api/apiError';
import {
  PRICE_RATING_ALREADY_SUBMITTED_CODE,
  submitPriceRating,
  VIRTUAL_ORDERS_QUERY_KEY,
  type SavedPriceRating,
} from '../../api/virtualOrders';
import type { PriceRatingSubmission, SubmitPriceRating } from './OrderPriceRatings';

/**
 * 가격 평가 저장(POST /virtual-orders/{id}/price-ratings, ROC-315). 주문 카드 하단이 쓰는 SubmitPriceRating을 만든다.
 * - 저장되면 주문 목록 쿼리를 무효화해 서버의 priceRating으로 다시 판단하게 한다(다시 들어와도 묻지 않는다). 무효화는 기다리지 않는다.
 * - 409 PRICE_RATING_ALREADY_SUBMITTED는 이미 저장돼 있다는 뜻이라(네트워크 재시도 대비) 성공처럼 다룬다.
 * - 그 밖의 오류(400·403·404·5xx·연결 실패)는 그대로 거절해 줄이 남고 다시 고를 수 있게 한다. 행동 이벤트(price_rating)는 보내지 않는다.
 * 요청 하나가 끝날 때까지 줄마다 따로 기다려 여러 줄을 동시에 제출할 수 있다. 돌려주는 함수는 렌더 사이에 같아 memo 카드가 다시 그려지지 않는다.
 */
export function useSubmitPriceRating(): SubmitPriceRating {
  const queryClient = useQueryClient();
  const mutation = useMutation<SavedPriceRating | null, ApiError, PriceRatingSubmission>({
    mutationFn: async ({ orderId, productId, rating }) => {
      try {
        return await submitPriceRating(orderId, { productId, rating });
      } catch (error) {
        if (error instanceof ApiError && error.code === PRICE_RATING_ALREADY_SUBMITTED_CODE) {
          return null;
        }
        throw error;
      }
    },
    retry: false,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: VIRTUAL_ORDERS_QUERY_KEY });
    },
  });
  const { mutateAsync } = mutation;
  return useCallback(
    async (submission) => {
      await mutateAsync(submission);
    },
    [mutateAsync],
  );
}
