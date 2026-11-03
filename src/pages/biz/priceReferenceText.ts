import { ApiError } from '../../api/apiError';
import { toLoadError } from '../../components/shop/loadError';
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
 * 정상 문구는 Figma 50:347("가격 참고(서버 계산·예시): 중앙값 · 25~75% · 비교 상품 · 갱신")의 순서를 따르되,
 * FR-007/AC-03의 비교 기준(같은 소분류)을 괄호 안에 넣었다.
 * 가격은 100g(ml)당 값이고(공통 ADR-041) Figma 문구에는 아직 단위가 없다. 날짜는 조회일이 아니라
 * 지금 결과를 처음 계산한 시각이라 "갱신"이 아닌 "기준 시점"으로 쓴다(backend ADR 2026-11-03-category-price-stats).
 */
export const PRICE_REFERENCE_NOT_FOUND_TEXT =
  '이 소분류는 아직 가격 참고 정보가 없어요. 테스트 가격은 직접 정해 주세요.';
export const PRICE_REFERENCE_ERROR_TEXT = '가격 참고를 불러오지 못했어요.';
export const PRICE_REFERENCE_LOADING_LABEL = '가격 참고를 불러오는 중';

/** 응답 표에 남아 있지만 백엔드가 더 이상 내지 않는 오류 코드(표본이 없으면 200 insufficient). */
const PRICE_STATS_NOT_FOUND_CODE = 'PRICE_STATS_NOT_FOUND';

function formatWon(value: number): string {
  return `${NUMBER_FORMATTER.format(value)}원`;
}

/**
 * "100g당 중앙값 1,863원 · 25~75% 1,370~1,888원". 가격 오류 문구에도 붙인다(Figma 50:420·50:537).
 * 대표값은 중앙값, 범위는 25%~75% 값이다(공통 ADR-035). 가격은 100g(ml)당이라 테스트 가격과 단위가 다르다.
 * 그래서 테스트 가격을 환산해 비교하지 않고 서버가 준 값만 그대로 보인다.
 */
export function priceStatsSummary(stats: PriceStatsOk): string {
  return `100${stats.amountUnit}당 중앙값 ${formatWon(stats.medianPrice)} · 25~75% ${NUMBER_FORMATTER.format(stats.p25Price)}~${formatWon(stats.p75Price)}`;
}

export function priceStatsText(stats: PriceStatsOk): string {
  const computedDate = DATE_FORMATTER.format(new Date(stats.computedAt));
  return `가격 참고(같은 소분류 기준): ${priceStatsSummary(stats)} · 비교 상품 ${stats.sampleCount}개 · 기준 시점 ${computedDate}`;
}

/** 모바일 문구(Figma 53:1351): "가격 참고: 중앙값 4,350원 · 25~75% 1,500~8,900원 · 12개". */
export function priceStatsShortText(stats: PriceStatsOk): string {
  return `가격 참고: ${priceStatsSummary(stats)} · ${stats.sampleCount}개`;
}

export function insufficientText(sampleCount: number): string {
  return `같은 소분류 상품이 ${sampleCount}개뿐이라 가격 참고를 계산할 수 없어요. 테스트 가격은 직접 정해 주세요.`;
}

/**
 * 가격 통계 조회 결과를 화면 상태로 바꾼다. undefined는 통계 없음(not-found)이다.
 * 기업 상품 등록(ROC-44)과 운영자 심사 화면(ROC-51)이 같은 함수를 쓴다.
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

/**
 * 가격 통계 조회 실패를 화면 상태로 바꾼다. 400 NOT_LEAF_CATEGORY·INVALID_INPUT, 404 NOT_FOUND, 연결 실패는
 * 서버 message·요청 ID를 담은 error 상태다. 백엔드가 더 이상 내지 않는 404 PRICE_STATS_NOT_FOUND만 통계 없음(not-found)으로 본다.
 */
export function toPriceReferenceErrorState(error: unknown): PriceReferenceState {
  if (error instanceof ApiError && error.code === PRICE_STATS_NOT_FOUND_CODE) {
    return { status: 'not-found' };
  }
  return { status: 'error', error: toLoadError(error) ?? {} };
}
