import type { LoadError } from '../../components/shop/LoadErrorNotice';

/*
 * 운영자 상세(SCR-026)의 테스트 가격 가격 참고(ROC-183).
 * 값은 GET /categories/{categoryId}/price-stats 응답이고, 필드 이름은 ROC-179(PR #81)의 새 형식과 같다
 * (중앙값·25%·75% 값, 표본 부족이면 세 값 null, 공통 ADR-035).
 * develop의 productCreateTypes.ts에는 아직 평균 필드가 있어, 그 파일을 고치지 않도록 운영자 상세에 필요한 값만 여기 둔다.
 * #81이 머지되면 이 파일을 지우고 아래처럼 바꾼다.
 * - ReviewPriceStats → productCreateTypes.ts의 PriceStatsResponse
 * - ReviewPriceReference → Exclude<PriceReferenceState, { status: 'idle' }>(productCreateTypes.ts)
 * - toReviewPriceReference → priceReferenceText.ts의 toPriceReferenceState
 * - reviewFormat.ts의 REVIEW_PRICE_ERROR_TEXT·REVIEW_PRICE_LOADING_LABEL → priceReferenceText.ts의
 *   PRICE_REFERENCE_ERROR_TEXT·PRICE_REFERENCE_LOADING_LABEL
 */

/** price-stats 200 · status "ok" 중 화면이 쓰는 값. */
export interface ReviewPriceStatsOk {
  status: 'ok';
  sampleCount: number;
  medianPrice: number;
  p25Price: number;
  p75Price: number;
  /** ISO 8601 UTC */
  computedAt: string;
}

/** price-stats 200 · status "insufficient"(표본 부족). 가격 값은 모두 null이다. */
export interface ReviewPriceStatsInsufficient {
  status: 'insufficient';
  sampleCount: number;
  medianPrice: null;
  p25Price: null;
  p75Price: null;
  computedAt: string;
}

export type ReviewPriceStats = ReviewPriceStatsOk | ReviewPriceStatsInsufficient;

/**
 * 검토 항목 테스트 가격 줄의 가격 참고 상태.
 * - not-found: 404 PRICE_STATS_NOT_FOUND(통계 없음)
 * - error: 그 밖의 조회 실패
 * 참고 가격은 판단 근거일 뿐 승인·반려 기준을 정하지 않는다.
 */
export type ReviewPriceReference =
  | { status: 'loading' }
  | { status: 'ok'; stats: ReviewPriceStatsOk }
  | { status: 'insufficient'; sampleCount: number }
  | { status: 'not-found' }
  | { status: 'error'; error: LoadError };

/** 조회 결과를 화면 상태로 바꾼다. undefined는 404 PRICE_STATS_NOT_FOUND(통계 없음)다. */
export function toReviewPriceReference(stats: ReviewPriceStats | undefined): ReviewPriceReference {
  if (!stats) return { status: 'not-found' };
  if (stats.status === 'insufficient') {
    return { status: 'insufficient', sampleCount: stats.sampleCount };
  }
  return { status: 'ok', stats };
}
