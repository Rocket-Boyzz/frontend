import { describe, expect, it } from 'vitest';
import {
  EMPTY_RATE_LABEL,
  formatCountDelta,
  formatDayLabel,
  formatInterval,
  formatIntervalRange,
  formatIntervalShort,
  formatPeriod,
  formatPeriodShort,
  formatPointDelta,
  formatPriceRange,
  formatPriceRangeShort,
  formatRate,
  formatRatioNumber,
  formatRatioTimes,
  formatSignedPercent,
  formatWeekRange,
  weekNumber,
  compareLabel,
  deltaTone,
} from './dashboardFormat';

describe('ROC-53 대시보드 숫자 표기(Figma 116:2005·124:2466)', () => {
  it('비율은 소수 한 자리 %로, 값이 없으면(조회자 0명) "-"로 보인다(지표 정의 2.2)', () => {
    expect(formatRate(0.332)).toBe('33.2%');
    expect(formatRate(0.274)).toBe('27.4%');
    expect(formatRate(0.22)).toBe('22.0%');
    expect(formatRate(null)).toBe('-');
    expect(EMPTY_RATE_LABEL).toBe('조회자 없음');
  });

  it('API 비율(소수 셋째 자리)을 다시 반올림하지 않고 ×100 소수 첫째 자리로 옮긴다(지표 정의 6절)', () => {
    expect(formatRate(0.195)).toBe('19.5%');
    expect(formatRate(0.145)).toBe('14.5%');
    expect(formatRate(0.001)).toBe('0.1%');
    expect(formatRate(0)).toBe('0.0%');
    expect(formatRate(1)).toBe('100.0%');
    expect(formatPointDelta(0.145, 0.1)).toBe('+4.5%p');
    expect(formatSignedPercent(-0.145)).toBe('−14.5%');
    expect(formatIntervalRange({ lower: 0.145, upper: 0.195 })).toBe('14.5~19.5%');
  });

  it('95% 구간을 "95% 구간 27.2% ~ 39.7%"로 보인다', () => {
    expect(formatInterval({ lower: 0.272, upper: 0.397 })).toBe('95% 구간 27.2% ~ 39.7%');
    expect(formatIntervalShort({ lower: 0.272, upper: 0.397 })).toBe('95% 27.2~39.7%');
  });

  it('%p 변화량은 부호를 붙이고 감소는 유니코드 빼기(−)를 쓴다', () => {
    expect(formatPointDelta(0.282, 0.333)).toBe('−5.1%p');
    expect(formatPointDelta(0.371, 0.332)).toBe('+3.9%p');
    expect(formatPointDelta(0.274, 0.277)).toBe('−0.3%p');
    expect(formatPointDelta(null, 0.3)).toBeNull();
  });

  it('사람 수 변화량은 "+2명"·"−8명"', () => {
    expect(formatCountDelta(71, 79)).toBe('−8명');
    expect(formatCountDelta(73, 71)).toBe('+2명');
    expect(formatCountDelta(10, 10)).toBe('±0명');
  });

  it('배수는 "1.51배", 부호 있는 %는 "+9.4%"', () => {
    expect(formatRatioTimes(1.509)).toBe('1.51배');
    // 배수 숫자 부분(소수 둘째 자리 고정). AI 인사이트 근거 표는 지표 이름에 "(배)"가 있어 숫자만 쓴다(ROC-61).
    expect(formatRatioNumber(1.509)).toBe('1.51');
    expect(formatRatioNumber(0.85)).toBe('0.85');
    expect(formatRatioNumber(2)).toBe('2.00');
    expect(formatSignedPercent(0.094)).toBe('+9.4%');
    expect(formatSignedPercent(-0.05)).toBe('−5.0%');
  });

  it('변화량 색: 증가는 ok, 감소는 err, 0은 기본', () => {
    expect(deltaTone('+3.9%p')).toBe('up');
    expect(deltaTone('−8명')).toBe('down');
    expect(deltaTone('±0명')).toBe('flat');
  });

  it('비교 기준 문구는 추이 단위를 따른다', () => {
    expect(compareLabel('week')).toBe('최근 주 vs 직전 주');
    expect(compareLabel('day')).toBe('마지막 날 vs 전날');
  });

  it('기간은 데스크톱 "2026-10-05 ~ 2026-10-25", 모바일 "10/05 ~ 10/25"', () => {
    expect(formatPeriod({ from: '2026-10-05', to: '2026-10-25' })).toBe('2026-10-05 ~ 2026-10-25');
    expect(formatPeriodShort({ from: '2026-10-05', to: '2026-10-25' })).toBe('10/05 ~ 10/25');
  });

  it('가격 범위는 데스크톱 "3,900 ~ 5,200원", 모바일 "3,900~5,200"', () => {
    expect(formatPriceRange(3900, 5200)).toBe('3,900 ~ 5,200원');
    expect(formatPriceRangeShort(3900, 5200)).toBe('3,900~5,200');
  });

  it('ROC-55 추이·고객군 표기', () => {
    expect(formatIntervalRange({ lower: 0.238, upper: 0.422 })).toBe('23.8~42.2%');
    expect(formatDayLabel('2026-10-05')).toBe('10/5');
    expect(formatDayLabel('2026-10-25')).toBe('10/25');
    expect(formatWeekRange('2026-10-05')).toBe('10/05~10/11');
  });

  it('ROC-55 주차는 진열한 주(Asia/Seoul, 월요일 시작)부터 센다', () => {
    // 2026-10-04T15:00Z = 10/05 00:00 KST(월)
    expect(weekNumber('2026-10-05', '2026-10-04T15:00:00Z')).toBe(1);
    expect(weekNumber('2026-10-19', '2026-10-04T15:00:00Z')).toBe(3);
    // 2026-10-07T10:00Z = 10/07 19:00 KST(수) → 그 주 월요일 10/05가 1주차
    expect(weekNumber('2026-10-12', '2026-10-07T10:00:00Z')).toBe(2);
  });
});

describe('ROC-56 1을 넘는 비율', () => {
  it('ROC-56: 전환율 1.5·10은 150.0%·1000.0%로 보인다(구매자가 조회 범위 밖에서 조회한 경우)', () => {
    expect(formatRate(1.5)).toBe('150.0%');
    expect(formatRate(10)).toBe('1000.0%');
  });
});
