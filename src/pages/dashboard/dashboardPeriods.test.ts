import { describe, expect, it } from 'vitest';
import {
  collectionDays,
  DEFAULT_PERIOD_ID,
  formatCollectionSpan,
  isPartialPeriod,
  periodOptions,
  toSeoulDate,
} from './dashboardPeriods';

describe('ROC-57 판정 보류 카드 둘째 줄: 진열일부터 고르면 수집 일수, 진열일 이후부터 고르면 고른 기간 일수', () => {
  const LISTED = '2026-10-19T15:00:00Z'; // Asia/Seoul 2026-10-20

  it('고른 기간이 진열일부터 시작하면 "수집 N일째"(진열일 ~ range.to)', () => {
    expect(formatCollectionSpan(LISTED, { from: '2026-10-20', to: '2026-10-25' })).toBe(
      '수집 6일째',
    );
  });

  it('진열일보다 이른 from이 와도 진열일부터 센다', () => {
    expect(formatCollectionSpan(LISTED, { from: '2026-10-05', to: '2026-10-25' })).toBe(
      '수집 6일째',
    );
  });

  it('진열일 이후에 시작하면 "고른 기간 N일"(range.from ~ range.to, 양 끝 포함)', () => {
    expect(formatCollectionSpan(LISTED, { from: '2026-10-22', to: '2026-10-25' })).toBe(
      '고른 기간 4일',
    );
  });

  it('진열 다음 날 하루만 고르면 "고른 기간 1일", 진열 당일 하루면 "수집 1일째"', () => {
    expect(formatCollectionSpan(LISTED, { from: '2026-10-21', to: '2026-10-21' })).toBe(
      '고른 기간 1일',
    );
    expect(formatCollectionSpan(LISTED, { from: '2026-10-20', to: '2026-10-20' })).toBe(
      '수집 1일째',
    );
  });
});

describe('ROC-181 고른 기간이 진열일 이후에 시작하는지(운영 기간 일부만 고름)', () => {
  const LISTED = '2026-10-04T15:00:00Z'; // Asia/Seoul 2026-10-05

  it('진열일보다 뒤에 시작하면 true', () => {
    expect(isPartialPeriod(LISTED, { from: '2026-10-19', to: '2026-10-25' })).toBe(true);
    expect(isPartialPeriod(LISTED, { from: '2026-10-06', to: '2026-10-06' })).toBe(true);
  });

  it('진열일(Asia/Seoul)에 시작하거나 그보다 이르면 false', () => {
    expect(isPartialPeriod(LISTED, { from: '2026-10-05', to: '2026-10-25' })).toBe(false);
    expect(isPartialPeriod(LISTED, { from: '2026-10-01', to: '2026-10-25' })).toBe(false);
  });
});

describe('ROC-57 수집 일수는 진열일(Asia/Seoul)을 1일째로 센다', () => {
  it('10/20 진열이면 10/25는 6일째, 진열 당일은 1일째다', () => {
    expect(collectionDays('2026-10-19T15:00:00Z', '2026-10-25')).toBe(6);
    expect(collectionDays('2026-10-19T15:00:00Z', '2026-10-20')).toBe(1);
  });
});

describe('ROC-55 기간 선택지는 상품 운영 기간 안에서만 만든다(지표 정의 3.1·3.2)', () => {
  it('진열 시각(UTC)을 Asia/Seoul 날짜로 바꾼다', () => {
    expect(toSeoulDate('2026-10-04T15:00:00Z')).toBe('2026-10-05');
    expect(toSeoulDate('2026-10-11T14:59:59Z')).toBe('2026-10-11');
  });

  it('운영 기간 전체가 첫 선택지(기본값)이고, 최근 2주·1주는 운영 기간 안일 때만 둔다', () => {
    expect(periodOptions('2026-10-04T15:00:00Z', '2026-10-25')).toEqual([
      { id: 'all', from: '2026-10-05', to: '2026-10-25' },
      { id: 'last-2-weeks', from: '2026-10-12', to: '2026-10-25' },
      { id: 'last-week', from: '2026-10-19', to: '2026-10-25' },
    ]);
    // 10/12 진열: 최근 2주가 운영 기간 전체와 같아 빠진다
    expect(periodOptions('2026-10-11T15:00:00Z', '2026-10-25')).toEqual([
      { id: 'all', from: '2026-10-12', to: '2026-10-25' },
      { id: 'last-week', from: '2026-10-19', to: '2026-10-25' },
    ]);
    // 진열한 지 1주가 안 되면 전체만
    expect(periodOptions('2026-10-21T15:00:00Z', '2026-10-25')).toEqual([
      { id: 'all', from: '2026-10-22', to: '2026-10-25' },
    ]);
    expect(DEFAULT_PERIOD_ID).toBe('all');
  });
});
