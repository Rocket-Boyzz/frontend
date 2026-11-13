import { ApiError } from '../api/apiError';
import { buildWorldCupRanking } from './worldCupFakeRanking';
import { FAKE_CANDIDATES, FAKE_WORLD_CUPS } from './worldCupFakeData';
import type {
  WorldCupApi,
  WorldCupCandidate,
  WorldCupDetail,
  WorldCupRanking,
  WorldCupResult,
  WorldCupResultReceipt,
} from '../api/worldCups';

/*
 * 화면 테스트용 가짜 소비자 월드컵 API(ADR 2026-11-10-worldcup-mock-first의 목업 구현을 ROC-291에서 이곳으로 옮겼다).
 * 실제 앱은 이 파일을 쓰지 않는다(worldCupApi는 /api/v1을 부른다). 화면 테스트가 src/test/worldCupApi.ts로 worldCupApi 자리에 끼운다.
 * 규칙: 후보 8개 고정, 대진 순서는 요청마다 무작위, 같은 소비자의 중복 참여 허용.
 * 결과는 이 구현 인스턴스의 메모리에만 쌓인다. 같은 결과 id는 한 번만 센다.
 * 후보 상품·월드컵 데이터는 worldCupFakeData.ts에 둔다.
 */

/** 실제 요청처럼 로딩 상태가 잠깐 보이게 하는 응답 지연(ms). */
export const FAKE_LATENCY_MS = 200;

function toCandidate(index: number): WorldCupCandidate {
  return { ...FAKE_CANDIDATES[index] };
}

/** Fisher-Yates. 난수 함수는 0 이상 1 미만을 돌려준다(테스트가 고정 값을 넘긴다). */
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

interface FakeWorldCupApiOptions {
  /** 응답 지연(ms). 테스트는 0을 넘긴다. */
  latencyMs?: number;
  random?: () => number;
}

function wait(latencyMs: number): Promise<void> {
  return latencyMs > 0
    ? new Promise((resolve) => setTimeout(resolve, latencyMs))
    : Promise.resolve();
}

function notFoundError(): ApiError {
  return new ApiError({
    status: 404,
    code: 'WORLD_CUP_NOT_FOUND',
    message: '월드컵을 찾을 수 없어요.',
  });
}

/** 월드컵 하나에 쌓인 결과. */
interface ResultTally {
  winCounts: Map<string, number>;
  completedCount: number;
  savedIds: Set<string>;
}

export function createFakeWorldCupApi({
  latencyMs = FAKE_LATENCY_MS,
  random = Math.random,
}: FakeWorldCupApiOptions = {}): WorldCupApi {
  const tallies = new Map<string, ResultTally>(
    FAKE_WORLD_CUPS.map(({ summary, candidateIndexes, seedWinCounts }) => [
      summary.id,
      {
        winCounts: new Map(
          candidateIndexes.map((candidateIndex, position) => [
            FAKE_CANDIDATES[candidateIndex].id,
            seedWinCounts[position],
          ]),
        ),
        completedCount: seedWinCounts.reduce((sum, count) => sum + count, 0),
        savedIds: new Set<string>(),
      },
    ]),
  );

  function findCup(worldCupId: string) {
    const cup = FAKE_WORLD_CUPS.find(({ summary }) => summary.id === worldCupId);
    const tally = tallies.get(worldCupId);
    if (!cup || !tally) throw notFoundError();
    return { cup, tally };
  }

  return {
    async getWorldCups() {
      await wait(latencyMs);
      return FAKE_WORLD_CUPS.map(({ summary, coverProducts }) => ({
        ...summary,
        coverProducts: coverProducts.map((product) => ({ ...product })),
      }));
    },
    async getWorldCup(worldCupId: string): Promise<WorldCupDetail> {
      await wait(latencyMs);
      const { cup } = findCup(worldCupId);
      return {
        ...cup.summary,
        candidates: shuffle(cup.candidateIndexes.map(toCandidate), random),
      };
    },
    async submitResult(
      worldCupId: string,
      { id, winnerProductId }: WorldCupResult,
    ): Promise<WorldCupResultReceipt> {
      await wait(latencyMs);
      const { cup, tally } = findCup(worldCupId);
      const isCandidate = cup.candidateIndexes.some(
        (candidateIndex) => FAKE_CANDIDATES[candidateIndex].id === winnerProductId,
      );
      if (!isCandidate) {
        throw new ApiError({
          status: 400,
          code: 'INVALID_INPUT',
          message: '이 월드컵의 후보가 아닌 상품이에요.',
        });
      }
      // 같은 id는 한 번만 저장한다(중복은 성공으로 돌려준다).
      if (tally.savedIds.has(id)) return { saved: [], duplicates: [id] };
      tally.savedIds.add(id);
      tally.winCounts.set(winnerProductId, (tally.winCounts.get(winnerProductId) ?? 0) + 1);
      tally.completedCount += 1;
      return { saved: [id], duplicates: [] };
    },
    async getRanking(worldCupId: string): Promise<WorldCupRanking> {
      await wait(latencyMs);
      const { cup, tally } = findCup(worldCupId);
      return buildWorldCupRanking(
        cup.candidateIndexes.map(toCandidate),
        tally.winCounts,
        tally.completedCount,
      );
    },
  };
}
