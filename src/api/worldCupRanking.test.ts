import { describe, expect, it } from 'vitest';
import { formatRankingSummary, formatWinRate } from './worldCupRanking';

/*
 * TC 시나리오 없음: ROC-297 — 우승 비율은 서버가 준 값을 소수 첫째 자리까지 %로 쓴다(공통 ADR-070 결정 12).
 * 순위·우승 횟수·비율 계산은 서버가 한다(ROC-291에서 프론트의 계산을 걷어냈다).
 */

describe('formatWinRate', () => {
  it('ROC-297: 소수 첫째 자리까지 쓰고 0이나 정수면 소수점을 붙이지 않는다', () => {
    expect(formatWinRate(29.2)).toBe('29.2%');
    expect(formatWinRate(25)).toBe('25%');
    expect(formatWinRate(0)).toBe('0%');
  });
});

describe('formatRankingSummary', () => {
  it('ROC-297: 완료된 판 수를 "N판 중 우승 횟수 순이에요"로 쓴다', () => {
    expect(formatRankingSummary({ completedCount: 24, items: [] })).toBe(
      '24판 중 우승 횟수 순이에요',
    );
  });
});
