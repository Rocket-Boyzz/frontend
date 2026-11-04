import { describe, expect, it, vi } from 'vitest';
import {
  collectionDays,
  DEFAULT_PERIOD_ID,
  formatCollectionSpan,
  isPartialPeriod,
  operatingEndDate,
  periodOptions,
  productPeriodOptions,
  todaySeoul,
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

describe('ROC-54 오늘(Asia/Seoul) 날짜', () => {
  it('UTC 시각을 Asia/Seoul 날짜로 바꾼다(자정 경계)', () => {
    expect(todaySeoul(() => new Date('2026-10-25T14:59:59Z'))).toBe('2026-10-25');
    expect(todaySeoul(() => new Date('2026-10-25T15:00:00Z'))).toBe('2026-10-26');
  });

  it('연말·연초도 Asia/Seoul 날짜로 센다', () => {
    expect(todaySeoul(() => new Date('2026-12-31T15:00:00Z'))).toBe('2027-01-01');
  });

  it('시각을 주입하지 않으면 시스템 시각을 쓴다(테스트는 vi.setSystemTime으로 고정한다)', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-11-04T16:00:00Z'));
      expect(todaySeoul()).toBe('2026-11-05');
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('ROC-54 상품의 운영 기간 끝: 내린 상품은 내린 날, 진열 중이면 오늘(지표 정의 3.1)', () => {
  const LISTED = '2026-10-04T15:00:00Z'; // Asia/Seoul 2026-10-05
  const TODAY = '2026-10-25';

  it('진열 중(hiddenAt null)이면 오늘이다', () => {
    expect(operatingEndDate({ listedAt: LISTED, hiddenAt: null }, TODAY)).toBe('2026-10-25');
  });

  it('내린 상품은 hiddenAt의 Asia/Seoul 날짜다(내린 날도 포함)', () => {
    expect(operatingEndDate({ listedAt: LISTED, hiddenAt: '2026-10-20T14:59:59Z' }, TODAY)).toBe(
      '2026-10-20',
    );
    expect(operatingEndDate({ listedAt: LISTED, hiddenAt: '2026-10-20T15:00:00Z' }, TODAY)).toBe(
      '2026-10-21',
    );
  });

  it('오늘 내린 상품의 끝은 오늘이다', () => {
    expect(operatingEndDate({ listedAt: LISTED, hiddenAt: '2026-10-25T01:00:00Z' }, TODAY)).toBe(
      '2026-10-25',
    );
  });

  it('hiddenAt이 오늘보다 뒤면(브라우저 시계가 느림) 끝은 오늘이다(서버 KstDateRange.operatingPeriod의 min(내린 날, 오늘))', () => {
    expect(operatingEndDate({ listedAt: LISTED, hiddenAt: '2026-10-27T03:00:00Z' }, TODAY)).toBe(
      '2026-10-25',
    );
    // 내린 날이 오늘과 같으면 그대로, 내일 0시(Asia/Seoul)면 오늘로 자른다
    expect(operatingEndDate({ listedAt: LISTED, hiddenAt: '2026-10-25T14:59:59Z' }, TODAY)).toBe(
      '2026-10-25',
    );
    expect(operatingEndDate({ listedAt: LISTED, hiddenAt: '2026-10-25T15:00:00Z' }, TODAY)).toBe(
      '2026-10-25',
    );
  });

  it('hiddenAt이 오늘보다 뒤여도 기간 선택지는 오늘까지만 만든다', () => {
    expect(
      productPeriodOptions({ listedAt: LISTED, hiddenAt: '2026-10-30T03:00:00Z' }, TODAY),
    ).toEqual([
      { id: 'all', from: '2026-10-05', to: '2026-10-25' },
      { id: 'last-2-weeks', from: '2026-10-12', to: '2026-10-25' },
      { id: 'last-week', from: '2026-10-19', to: '2026-10-25' },
    ]);
  });

  it('끝이 진열일보다 앞서면(시계 차이) 진열일 하루로 본다(서버 KstDateRange와 같다)', () => {
    expect(operatingEndDate({ listedAt: LISTED, hiddenAt: '2026-10-04T10:00:00Z' }, TODAY)).toBe(
      '2026-10-05',
    );
    // 진열 시각이 오늘보다 뒤인 경우(브라우저 시계가 느림)
    expect(operatingEndDate({ listedAt: '2026-10-25T15:30:00Z', hiddenAt: null }, TODAY)).toBe(
      '2026-10-26',
    );
  });
});

describe('ROC-54 상품별 기간 선택지(진열일 ~ 오늘 또는 내린 날)', () => {
  const LISTED = '2026-10-04T15:00:00Z'; // Asia/Seoul 2026-10-05

  it('진열 중 상품은 진열일~오늘이고 최근 2주·1주가 운영 기간 안일 때만 있다', () => {
    expect(productPeriodOptions({ listedAt: LISTED, hiddenAt: null }, '2026-10-25')).toEqual([
      { id: 'all', from: '2026-10-05', to: '2026-10-25' },
      { id: 'last-2-weeks', from: '2026-10-12', to: '2026-10-25' },
      { id: 'last-week', from: '2026-10-19', to: '2026-10-25' },
    ]);
  });

  it('내린 상품은 내린 날까지이고, 최근 기간도 내린 날 기준이다(오늘이 아니다)', () => {
    expect(
      productPeriodOptions({ listedAt: LISTED, hiddenAt: '2026-10-20T03:00:00Z' }, '2026-10-25'),
    ).toEqual([
      { id: 'all', from: '2026-10-05', to: '2026-10-20' },
      { id: 'last-2-weeks', from: '2026-10-07', to: '2026-10-20' },
      { id: 'last-week', from: '2026-10-14', to: '2026-10-20' },
    ]);
  });

  it('진열한 지 하루인 상품은 하루짜리 전체만 있다(진열 당일이 오늘)', () => {
    expect(
      productPeriodOptions({ listedAt: '2026-10-24T16:00:00Z', hiddenAt: null }, '2026-10-25'),
    ).toEqual([{ id: 'all', from: '2026-10-25', to: '2026-10-25' }]);
  });

  it('진열한 날 내린 상품은 그 하루만이다', () => {
    expect(
      productPeriodOptions(
        { listedAt: '2026-10-24T16:00:00Z', hiddenAt: '2026-10-25T05:00:00Z' },
        '2026-11-01',
      ),
    ).toEqual([{ id: 'all', from: '2026-10-25', to: '2026-10-25' }]);
  });

  it('진열 7일째까지는 최근 1주가 운영 기간 전체와 같아 없고, 8일째부터 생긴다', () => {
    // 10/05 진열: 10/11이 7일째 → 최근 1주(10/05~10/11)가 전체와 같다
    expect(productPeriodOptions({ listedAt: LISTED, hiddenAt: null }, '2026-10-11')).toEqual([
      { id: 'all', from: '2026-10-05', to: '2026-10-11' },
    ]);
    expect(productPeriodOptions({ listedAt: LISTED, hiddenAt: null }, '2026-10-12')).toEqual([
      { id: 'all', from: '2026-10-05', to: '2026-10-12' },
      { id: 'last-week', from: '2026-10-06', to: '2026-10-12' },
    ]);
  });
});
