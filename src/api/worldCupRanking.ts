import type { WorldCupRanking } from './worldCups';

/** 랭킹에 올릴 후보. 브랜드·회사명·상품 유형은 넣지 않는다(BR-003). */
export interface RankingCandidate {
  id: string;
  name: string;
  imageUrl: string;
}

/**
 * 우승 횟수로 랭킹을 만든다(공통 ADR-070 결정 12, 목업 구현용).
 * - 후보를 모두 넣는다(0회 포함). 우승 횟수 내림차순, 같으면 상품 이름 순이다.
 * - winRate는 우승 횟수 / 완료된 판 수를 %로 쓰고 소수 첫째 자리까지 반올림한다. 완료된 판이 없으면 0이다.
 */
export function buildWorldCupRanking(
  candidates: readonly RankingCandidate[],
  winCounts: ReadonlyMap<string, number>,
  completedCount: number,
): WorldCupRanking {
  const entries = candidates
    .map(({ id, name, imageUrl }) => ({
      product: { id, name, imageUrl },
      winCount: winCounts.get(id) ?? 0,
    }))
    .sort((a, b) => b.winCount - a.winCount || a.product.name.localeCompare(b.product.name, 'ko'));
  return {
    completedCount,
    items: entries.map((entry, index) => ({
      rank: index + 1,
      ...entry,
      winRate: completedCount === 0 ? 0 : Math.round((entry.winCount / completedCount) * 1000) / 10,
    })),
  };
}

const WIN_RATE_FORMAT = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 });

/** 우승 비율을 글자로 쓴다. 예: 29.2 → "29.2%", 25 → "25%", 0 → "0%" */
export function formatWinRate(winRate: number): string {
  return `${WIN_RATE_FORMAT.format(winRate)}%`;
}

/** 랭킹 설명 글. 예: "24판 중 우승 횟수 순이에요" */
export function formatRankingSummary({ completedCount }: WorldCupRanking): string {
  return `${completedCount}판 중 우승 횟수 순이에요`;
}
