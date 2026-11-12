import type { WorldCupRanking } from '../api/worldCups';

/*
 * 화면 테스트용 가짜 월드컵 API(worldCupFake·companyWorldCupFake)가 랭킹을 만드는 데 쓴다. 실제 랭킹은 서버가 계산한다.
 * 서버와 다른 점: 이름 순을 한국어 사전 순(localeCompare)으로 센다(서버는 문자 코드 순이고 같으면 id 순).
 */

/** 랭킹에 올릴 후보. 브랜드·회사명·상품 유형은 넣지 않는다(BR-003). */
export interface RankingCandidate {
  id: string;
  name: string;
  imageUrl: string;
}

/**
 * 우승 횟수로 랭킹을 만든다(공통 ADR-070 결정 12, 가짜 구현용).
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
