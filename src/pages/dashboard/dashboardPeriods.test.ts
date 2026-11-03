import { describe, expect, it } from 'vitest';
import { collectionDays, DEFAULT_PERIOD_ID, periodOptions, toSeoulDate } from './dashboardPeriods';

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
