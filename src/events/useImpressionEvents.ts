import { useEffect } from 'react';
import { impressionRecord, toConditionKey } from './impressionRecord';
import { getTrackingConsumerId, trackEvents } from './trackEvent';

/** 노출을 센 상품. 카드에 보여 준 가격(price)을 presentedPrice로 보낸다. */
interface ImpressionProduct {
  id: string;
  price: number;
}

interface UseImpressionEventsOptions {
  /** 화면 이름. 예: 'shop', 'home'. 서버로 보내지 않고 중복을 가르는 키에만 쓴다. */
  screen: string;
  /** 목록 조건(분류·검색어·정렬 등). 바뀌면 같은 상품도 새 목록으로 보고 다시 센다. */
  condition: Readonly<Record<string, string | number | boolean | null | undefined>>;
  /** 지금 목록에 그려진 상품. 로딩·오류·빈 결과에서는 빈 배열을 넘긴다. 더 보기로 붙은 만큼만 늘어난다. */
  products: readonly ImpressionProduct[];
}

/**
 * 목록에 그려진 상품 카드의 노출(impression) 이벤트를 보낸다(ROC-76, 공통 ADR-044·frontend ADR 2026-11-04).
 *
 * - 노출은 그려진 카드다. 뷰포트 진입은 따지지 않는다. 더 보기로 붙은 카드는 붙은 만큼만 센다.
 * - 한 화면, 한 목록 조건, 한 계정에서 상품당 1건이다. 다시 불러오기·다시 그리기·StrictMode·새로고침으로는 다시 세지 않고
 *   (sessionStorage 기록, impressionRecord), 목록 조건이 바뀌면 다시 센다.
 * - 로그인한 소비자가 아니면 보내지도, 보낸 것으로 기록하지도 않는다. 이후 소비자가 로그인해 같은 목록을 보면 센다.
 * - 보낸 기록은 이벤트를 큐에 넣은 직후 남긴다. 전송이 늦어지거나 실패해도 큐가 다시 보내므로 화면이 다시 넣지 않는다.
 *
 * 한계: 소비자 id를 effect 실행 시점에 읽고 의존성에 계정이 없다. 화면이 마운트된 채 계정만 바뀌면 조건이나 데이터가 바뀌기 전까지
 * 새 계정의 노출이 나가지 않는다. 지금 라우팅은 계정 전환 때 화면을 다시 마운트하므로 실제로는 생기지 않는다.
 *
 * 장보기(SCR-006)가 쓴다. 홈(SCR-005)은 상품이 아직 목 데이터라 ROC-192에서 실제 상품으로 바꾼 뒤 같은 훅을 붙인다.
 */
export function useImpressionEvents({ screen, condition, products }: UseImpressionEventsOptions) {
  const conditionKey = toConditionKey(condition);

  useEffect(() => {
    if (products.length === 0) return;
    const consumerId = getTrackingConsumerId();
    if (!consumerId) return;

    const scope = { consumerId, screen, condition: conditionKey };
    const unsentIds = new Set(
      impressionRecord.filterUnsent(
        scope,
        products.map((product) => product.id),
      ),
    );
    if (unsentIds.size === 0) return;

    const items = products
      .filter((product) => unsentIds.delete(product.id))
      .map((product) => ({ productId: product.id, presentedPrice: product.price }));
    trackEvents('impression', items);
    impressionRecord.markSent(
      scope,
      items.map((item) => item.productId),
    );
  }, [screen, conditionKey, products]);
}
