import type { PriceReferenceState, PriceStatsOk, PriceStatsResponse } from './productCreateTypes';

const NUMBER_FORMATTER = new Intl.NumberFormat('ko-KR');
// 날짜 경계는 Asia/Seoul 기준(api-convention). 예: 2026. 10. 20.
const DATE_FORMATTER = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** 소분류를 고르기 전 안내. Figma 193:3440 테스트 가격 도움말 문구. */
export const PRICE_REFERENCE_IDLE_TEXT =
  '중분류·소분류를 고르면 같은 분류 상품의 가격 참고를 보여 드려요.';

/*
 * 아래 상태 문구는 문서·Figma에 원문이 없어 기존 말투(해요체)로 정했다.
 * 정상 문구는 Figma 50:347("가격 참고(서버 계산·예시): 평균 · 범위 · 비교 상품 · 갱신")의 순서를 따르되,
 * FR-007/AC-03의 비교 기준(같은 소분류)을 괄호 안에 넣었다.
 */
export const PRICE_REFERENCE_NOT_FOUND_TEXT =
  '이 소분류는 아직 가격 참고 정보가 없어요. 테스트 가격은 직접 정해 주세요.';
export const PRICE_REFERENCE_ERROR_TEXT = '가격 참고를 불러오지 못했어요.';
export const PRICE_REFERENCE_LOADING_LABEL = '가격 참고를 불러오는 중';

function formatWon(value: number): string {
  return `${NUMBER_FORMATTER.format(value)}원`;
}

/** "평균 4,350원 · 범위 1,500~8,900원". 가격 오류 문구에도 붙인다(Figma 50:537). */
export function priceStatsSummary(stats: PriceStatsOk): string {
  return `평균 ${formatWon(stats.avgPrice)} · 범위 ${NUMBER_FORMATTER.format(stats.refLowPrice)}~${formatWon(stats.refHighPrice)}`;
}

export function priceStatsText(stats: PriceStatsOk): string {
  const computedDate = DATE_FORMATTER.format(new Date(stats.computedAt));
  return `가격 참고(같은 소분류 기준): ${priceStatsSummary(stats)} · 비교 상품 ${stats.sampleCount}개 · 갱신 ${computedDate}`;
}

/** 모바일 문구(Figma 53:1312): "가격 참고: 평균 4,350원 · 범위 1,500~8,900원 · 12개". */
export function priceStatsShortText(stats: PriceStatsOk): string {
  return `가격 참고: ${priceStatsSummary(stats)} · ${stats.sampleCount}개`;
}

export function insufficientText(sampleCount: number): string {
  return `같은 소분류 상품이 ${sampleCount}개뿐이라 가격 참고를 계산할 수 없어요. 테스트 가격은 직접 정해 주세요.`;
}

/**
 * 가격 통계 조회 결과를 화면 상태로 바꾼다. undefined는 404 PRICE_STATS_NOT_FOUND(통계 없음)다.
 * ROC-44에서 실제 응답을 받을 때도 같은 함수를 쓴다.
 */
export function toPriceReferenceState(
  response: PriceStatsResponse | undefined,
): PriceReferenceState {
  if (!response) return { status: 'not-found' };
  if (response.status === 'insufficient') {
    return { status: 'insufficient', sampleCount: response.sampleCount };
  }
  return { status: 'ok', stats: response };
}
