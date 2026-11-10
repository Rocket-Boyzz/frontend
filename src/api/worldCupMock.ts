import { HOME_PRODUCT_MOCKS } from '../pages/shop/homeProductMocks';
import { ApiError } from './apiError';
import type { WorldCupApi, WorldCupCandidate, WorldCupDetail, WorldCupSummary } from './worldCups';

/*
 * 신상 월드컵 목업 구현(ADR 2026-11-10-worldcup-mock-first). 실제 /api/v1은 부르지 않는다.
 * 규칙: 후보 8개, 대진 순서는 요청마다 무작위, 같은 소비자의 중복 참여 허용(참여 기록을 남기지 않는다).
 * 후보 상품은 홈 목 상품(HOME_PRODUCT_MOCKS)을 재사용한다.
 */

/** 목 월드컵의 후보 수. */
export const MOCK_WORLD_CUP_SIZE = 8;

/** 실제 요청처럼 로딩 상태가 잠깐 보이게 하는 응답 지연(ms). */
export const MOCK_LATENCY_MS = 200;

/** 홈 목 상품에서 후보로 쓸 순서(HOME_PRODUCT_MOCKS의 위치). 월드컵마다 다른 8개를 고른다. */
const MOCK_CUPS: ReadonlyArray<{ summary: WorldCupSummary; candidateIndexes: readonly number[] }> =
  [
    {
      summary: {
        id: 'a2f4c7d0-3b1e-4f6a-9c85-7e0d1b2c3a01',
        title: '나왔으면 좋겠는 신상 월드컵 8강',
        description: '출시 전 신상과 스테디셀러가 둘씩 맞붙어요.',
        organizer: 'operator',
        roundSize: MOCK_WORLD_CUP_SIZE,
      },
      candidateIndexes: [0, 4, 8, 10, 1, 5, 9, 6],
    },
    {
      summary: {
        id: 'a2f4c7d0-3b1e-4f6a-9c85-7e0d1b2c3a02',
        title: '겨울 간식 8강',
        description: '따끈한 간식 신상과 스테디셀러가 맞붙어요.',
        organizer: 'operator',
        roundSize: MOCK_WORLD_CUP_SIZE,
      },
      candidateIndexes: [3, 7, 2, 9, 5, 1, 0, 8],
    },
    {
      summary: {
        id: 'a2f4c7d0-3b1e-4f6a-9c85-7e0d1b2c3a03',
        title: '면 요리 신상 8강',
        description: '기업이 등록한 면 요리 신상과 스테디셀러가 맞붙어요.',
        organizer: 'company',
        roundSize: MOCK_WORLD_CUP_SIZE,
      },
      candidateIndexes: [4, 5, 6, 7, 2, 1, 3, 0],
    },
  ];

function toCandidate(index: number): WorldCupCandidate {
  const { id, name, price, unitLabel, imageUrl } = HOME_PRODUCT_MOCKS[index];
  return { id, name, price, unitLabel, imageUrl };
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
      return MOCK_CUPS.map(({ summary }) => ({ ...summary }));
    },
    async getWorldCup(worldCupId: string): Promise<WorldCupDetail> {
      await wait(latencyMs);
      const cup = MOCK_CUPS.find(({ summary }) => summary.id === worldCupId);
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
