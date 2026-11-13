import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { ApiError } from '../../api/apiError';
import {
  PRICE_RATING_ALREADY_SUBMITTED_CODE,
  submitPriceRating,
  VIRTUAL_ORDERS_QUERY_KEY,
  type PriceRating,
  type SavedPriceRating,
  type VirtualOrderPage,
} from '../../api/virtualOrders';
import type { PriceRatingSubmission, SubmitPriceRating } from './OrderPriceRatings';

/** 주문 목록 캐시(useInfiniteQuery 데이터)의 모양. */
interface InfiniteOrders {
  pages: VirtualOrderPage[];
  pageParams: unknown[];
}

/**
 * 주문 목록 캐시에서 그 주문·품목의 priceRating만 고른 값으로 바꾼 새 데이터. 모양이 다르거나 해당 품목이 없으면 그대로 돌려준다.
 * 바뀐 쪽·주문·품목만 새 객체이고 나머지는 같은 참조라 주문 카드(memo)가 다른 카드는 다시 그리지 않는다.
 */
export function withPriceRating(
  data: InfiniteOrders | undefined,
  orderId: string,
  productId: string,
  rating: PriceRating,
): InfiniteOrders | undefined {
  if (!data || !Array.isArray(data.pages)) return data;
  let isChanged = false;
  const pages = data.pages.map((page) => {
    const items = page.items.map((order) => {
      if (order.id !== orderId) return order;
      const orderItems = order.items.map((item) =>
        item.productId === productId && item.priceRating !== rating
          ? { ...item, priceRating: rating }
          : item,
      );
      if (orderItems.every((item, index) => item === order.items[index])) return order;
      isChanged = true;
      return { ...order, items: orderItems };
    });
    return items.every((order, index) => order === page.items[index]) ? page : { ...page, items };
  });
  return isChanged ? { ...data, pages } : data;
}

/**
 * 가격 평가 저장(POST /virtual-orders/{id}/price-ratings, ROC-315). 주문 카드 하단이 쓰는 SubmitPriceRating을 만든다.
 * - 저장되면 먼저 주문 목록 캐시의 그 품목 priceRating을 고른 값으로 바꾸고(withPriceRating), 이어서 주문 목록 쿼리를 무효화해 서버 값으로 다시 판단하게 한다. 무효화는 기다리지 않는다.
 *   캐시를 먼저 바꾸는 것은 다시 받기가 늦거나 실패해도, 마이페이지를 나갔다 돌아와도 저장한 품목을 다시 묻지 않게 하려는 것이다. 서버 데이터가 기준이라 다시 받은 값이 이 값을 덮어쓴다.
 * - 409 PRICE_RATING_ALREADY_SUBMITTED는 이미 저장돼 있다는 뜻이라(네트워크 재시도 대비) 성공처럼 다루고, 캐시에도 고른 값을 넣는다(숨김 판단에만 쓴다).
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
    onSuccess: (_saved, { orderId, productId, rating }) => {
      queryClient.setQueriesData<InfiniteOrders>({ queryKey: VIRTUAL_ORDERS_QUERY_KEY }, (data) =>
        withPriceRating(data, orderId, productId, rating),
      );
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
