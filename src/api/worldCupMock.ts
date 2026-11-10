import { ApiError } from './apiError';
import { MOCK_CANDIDATES, MOCK_WORLD_CUPS } from './worldCupMockData';
import type { WorldCupApi, WorldCupCandidate, WorldCupDetail } from './worldCups';

/*
 * 상품 월드컵 목업 구현(ADR 2026-11-10-worldcup-mock-first). 실제 /api/v1은 부르지 않는다.
 * 규칙: 후보 8개, 대진 순서는 요청마다 무작위, 같은 소비자의 중복 참여 허용(참여 기록을 남기지 않는다).
 * 후보 상품·월드컵 목 데이터는 worldCupMockData.ts에 둔다(홈 픽스처는 쓰지 않는다).
 */

/** 실제 요청처럼 로딩 상태가 잠깐 보이게 하는 응답 지연(ms). */
export const MOCK_LATENCY_MS = 200;

function toCandidate(index: number): WorldCupCandidate {
  return { ...MOCK_CANDIDATES[index] };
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

interface MockWorldCupApiOptions {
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
    code: 'WORLDCUP_NOT_FOUND',
    message: '월드컵을 찾을 수 없어요.',
  });
}

export function createMockWorldCupApi({
  latencyMs = MOCK_LATENCY_MS,
  random = Math.random,
}: MockWorldCupApiOptions = {}): WorldCupApi {
  return {
    async getWorldCups() {
      await wait(latencyMs);
      return MOCK_WORLD_CUPS.map(({ summary }) => ({ ...summary }));
    },
    async getWorldCup(worldCupId: string): Promise<WorldCupDetail> {
      await wait(latencyMs);
      const cup = MOCK_WORLD_CUPS.find(({ summary }) => summary.id === worldCupId);
      if (!cup) throw notFoundError();
      return {
        ...cup.summary,
        candidates: shuffle(cup.candidateIndexes.map(toCandidate), random),
      };
    },
    async submitPick() {
      // 선택 이벤트 계약이 없어 어디에도 보내지 않고 기록하지도 않는다(중복 참여 허용).
      await wait(0);
    },
  };
}
