import { describe, expect, it } from 'vitest';
import { ApiError } from '../../api/apiError';
import {
  priceStatsShortText,
  priceStatsSummary,
  priceStatsText,
  toPriceReferenceErrorState,
  toPriceReferenceState,
} from './priceReferenceText';
import type { PriceStatsOk, PriceStatsResponse } from './productCreateTypes';

const OK: PriceStatsOk = {
  categoryId: 101,
  status: 'ok',
  sampleCount: 13,
  medianPrice: 1863,
  p25Price: 1370,
  p75Price: 1888,
  methodVersion: 'v1-per100-median-iqr',
  computedAt: '2026-11-03T01:02:03Z',
  amountUnit: 'g',
};

describe('ROC-44 가격 참고 문구(100g(ml)당 기준)', () => {
  it('요약은 단위를 붙인 100g당 중앙값과 25~75% 구간이다', () => {
    expect(priceStatsSummary(OK)).toBe('100g당 중앙값 1,863원 · 25~75% 1,370~1,888원');
  });

  it('ml 카테고리는 100ml당으로 쓴다', () => {
    expect(priceStatsSummary({ ...OK, amountUnit: 'ml' })).toBe(
      '100ml당 중앙값 1,863원 · 25~75% 1,370~1,888원',
    );
  });

  it('데스크톱 문구는 비교 상품 수와 기준 시점(처음 계산된 시각)을 붙인다', () => {
    expect(priceStatsText(OK)).toBe(
      '가격 참고(같은 소분류 기준): 100g당 중앙값 1,863원 · 25~75% 1,370~1,888원 · 비교 상품 13개 · 기준 시점 2026. 11. 03.',
    );
  });

  it('기준 시점의 날짜는 Asia/Seoul 기준이다', () => {
    // 2026-11-03T16:00Z = 서울 11월 4일 01시
    expect(priceStatsText({ ...OK, computedAt: '2026-11-03T16:00:00Z' })).toContain(
      '기준 시점 2026. 11. 04.',
    );
  });

  it('모바일 문구는 상품 수만 짧게 붙인다', () => {
    expect(priceStatsShortText(OK)).toBe(
      '가격 참고: 100g당 중앙값 1,863원 · 25~75% 1,370~1,888원 · 13개',
    );
  });
});

describe('ROC-44 toPriceReferenceState', () => {
  it('ok는 통계를 그대로, insufficient는 표본 수만 돌려주고, 응답이 없으면 not-found다', () => {
    expect(toPriceReferenceState(OK)).toEqual({ status: 'ok', stats: OK });
    const insufficient: PriceStatsResponse = {
      ...OK,
      status: 'insufficient',
      sampleCount: 0,
      medianPrice: null,
      p25Price: null,
      p75Price: null,
    };
    expect(toPriceReferenceState(insufficient)).toEqual({ status: 'insufficient', sampleCount: 0 });
    expect(toPriceReferenceState(undefined)).toEqual({ status: 'not-found' });
  });
});

describe('ROC-44 toPriceReferenceErrorState', () => {
  it('NOT_LEAF_CATEGORY·INVALID_INPUT·404 NOT_FOUND·연결 실패는 error 상태(서버 message·요청 ID)로 보인다', () => {
    const notLeaf = new ApiError({
      status: 400,
      code: 'NOT_LEAF_CATEGORY',
      message: '세부 카테고리(depth 3)가 아닙니다.',
      requestId: 'req_1',
    });
    expect(toPriceReferenceErrorState(notLeaf)).toEqual({
      status: 'error',
      error: { message: '세부 카테고리(depth 3)가 아닙니다.', requestId: 'req_1' },
    });
    const notFound = new ApiError({
      status: 404,
      code: 'NOT_FOUND',
      message: '카테고리를 찾을 수 없습니다.',
    });
    expect(toPriceReferenceErrorState(notFound)).toMatchObject({ status: 'error' });
    const network = new ApiError({ status: null, code: 'NETWORK_ERROR', message: '' });
    expect(toPriceReferenceErrorState(network)).toMatchObject({ status: 'error' });
  });

  it('응답 표에 남은 404 PRICE_STATS_NOT_FOUND는 통계 없음 상태로 보인다', () => {
    const error = new ApiError({ status: 404, code: 'PRICE_STATS_NOT_FOUND', message: '' });
    expect(toPriceReferenceErrorState(error)).toEqual({ status: 'not-found' });
  });
});
