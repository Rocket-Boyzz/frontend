import type { WorldCupRanking } from './worldCups';

/*
 * 랭킹 글자 만들기. 순위·우승 횟수·우승 비율은 서버가 계산해 주므로(backend ADR world-cup-ranking-api) 여기서 다시 계산하지 않는다.
 */

const WIN_RATE_FORMAT = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 });

/** 우승 비율을 글자로 쓴다. 예: 29.2 → "29.2%", 25 → "25%", 0 → "0%" */
export function formatWinRate(winRate: number): string {
  return `${WIN_RATE_FORMAT.format(winRate)}%`;
}

/** 랭킹 설명 글. 예: "24판 중 우승 횟수 순이에요" */
export function formatRankingSummary({ completedCount }: WorldCupRanking): string {
  return `${completedCount}판 중 우승 횟수 순이에요`;
}
