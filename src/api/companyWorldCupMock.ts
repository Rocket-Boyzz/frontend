import { ApiError } from './apiError';
import {
  MOCK_COMPANY_WORLD_CUP_SEEDS,
  MOCK_EXISTING_CANDIDATES,
  MOCK_OWN_CANDIDATES,
  type MockCompanyWorldCupSeed,
} from './companyWorldCupMockData';
import type {
  CompanyWorldCup,
  CompanyWorldCupApi,
  CompanyWorldCupCandidate,
  CreateCompanyWorldCupInput,
} from './companyWorldCups';
import {
  countCodePoints,
  WORLD_CUP_CANDIDATE_COUNT,
  WORLD_CUP_DESCRIPTION_MAX_LENGTH,
  WORLD_CUP_TITLE_MAX_LENGTH,
} from './companyWorldCupRules';
import { WORLD_CUP_ERROR_CODES } from './worldCupErrorCodes';
import { buildWorldCupRanking } from './worldCupRanking';

/*
 * 기업 상품 월드컵 목업 구현(ADR 2026-11-10-worldcup-mock-first, 공통 ADR-070). 실제 /api/v1은 부르지 않는다.
 * 규칙은 companyWorldCups.ts 머리 주석을 따른다. 등록·내리기는 이 구현 인스턴스의 메모리에만 반영되어 새로고침하면 처음 목록으로 돌아간다.
 * 소비자 월드컵 목록(worldCupMock)과는 아직 이어지지 않는다(범위 밖, ROC-291에서 연결).
 */

/** 실제 요청처럼 로딩 상태가 잠깐 보이게 하는 응답 지연(ms). */
export const MOCK_COMPANY_LATENCY_MS = 200;

interface MockCompanyWorldCupApiOptions {
  /** 응답 지연(ms). 테스트는 0을 넘긴다. */
  latencyMs?: number;
  /** 처음 등록돼 있는 월드컵과 후보·우승 횟수. 빈 배열이면 "등록한 월드컵 없음" 상태다. */
  initialSeeds?: readonly MockCompanyWorldCupSeed[];
  /** 우리 회사 진열 중 테스트 상품. 빈 배열이면 "진열 중인 상품 없음" 상태다. */
  ownCandidates?: readonly CompanyWorldCupCandidate[];
  existingCandidates?: readonly CompanyWorldCupCandidate[];
  /** 등록 시각·내린 시각과 id를 만든다. 테스트가 고정 값을 넘긴다. */
  now?: () => Date;
  createId?: () => string;
}

function wait(latencyMs: number): Promise<void> {
  return latencyMs > 0
    ? new Promise((resolve) => setTimeout(resolve, latencyMs))
    : Promise.resolve();
}

function badRequest(code: string, message: string): ApiError {
  return new ApiError({ status: 400, code, message });
}

function notFoundError(): ApiError {
  return new ApiError({
    status: 404,
    code: WORLD_CUP_ERROR_CODES.notFound,
    message: '월드컵을 찾을 수 없어요.',
  });
}

/** 월드컵과 그 후보·우승 횟수. */
interface StoredWorldCup {
  worldCup: CompanyWorldCup;
  candidateIds: readonly string[];
  winCounts: ReadonlyMap<string, number>;
}

function toStored({ worldCup, candidateIds, winCounts }: MockCompanyWorldCupSeed): StoredWorldCup {
  return {
    worldCup: { ...worldCup },
    candidateIds: [...candidateIds],
    winCounts: new Map(candidateIds.map((id, index) => [id, winCounts[index] ?? 0])),
  };
}

export function createMockCompanyWorldCupApi({
  latencyMs = MOCK_COMPANY_LATENCY_MS,
  initialSeeds = MOCK_COMPANY_WORLD_CUP_SEEDS,
  ownCandidates = MOCK_OWN_CANDIDATES,
  existingCandidates = MOCK_EXISTING_CANDIDATES,
  now = () => new Date(),
  createId = () => crypto.randomUUID(),
}: MockCompanyWorldCupApiOptions = {}): CompanyWorldCupApi {
  let stored: StoredWorldCup[] = initialSeeds.map(toStored);

  function findStored(worldCupId: string): StoredWorldCup {
    const target = stored.find(({ worldCup }) => worldCup.id === worldCupId);
    if (!target) throw notFoundError();
    return target;
  }

  return {
    async getCandidates() {
      await wait(latencyMs);
      return [...ownCandidates, ...existingCandidates].map((candidate) => ({ ...candidate }));
    },
    async getMyWorldCups() {
      await wait(latencyMs);
      return stored.map(({ worldCup }) => ({ ...worldCup }));
    },
    async createWorldCup({ title, description, candidateIds }: CreateCompanyWorldCupInput) {
      await wait(latencyMs);
      const trimmedTitle = title.trim();
      const trimmedDescription = description.trim();
      if (!trimmedTitle) throw badRequest('INVALID_INPUT', '월드컵 제목을 입력해 주세요.');
      if (countCodePoints(trimmedTitle) > WORLD_CUP_TITLE_MAX_LENGTH) {
        throw badRequest(
          'INVALID_INPUT',
          `월드컵 제목은 ${WORLD_CUP_TITLE_MAX_LENGTH}자까지 쓸 수 있어요.`,
        );
      }
      if (countCodePoints(trimmedDescription) > WORLD_CUP_DESCRIPTION_MAX_LENGTH) {
        throw badRequest(
          'INVALID_INPUT',
          `월드컵 소개는 ${WORLD_CUP_DESCRIPTION_MAX_LENGTH}자까지 쓸 수 있어요.`,
        );
      }
      if (candidateIds.length !== WORLD_CUP_CANDIDATE_COUNT) {
        throw badRequest(
          WORLD_CUP_ERROR_CODES.candidateCount,
          `후보는 ${WORLD_CUP_CANDIDATE_COUNT}개를 골라 주세요.`,
        );
      }
      const known = [...ownCandidates, ...existingCandidates];
      const picked = candidateIds.map((id) => known.find((candidate) => candidate.id === id));
      if (new Set(candidateIds).size !== candidateIds.length || picked.includes(undefined)) {
        throw badRequest(
          WORLD_CUP_ERROR_CODES.invalidCandidate,
          '월드컵에 넣을 수 없는 상품이 있어요.',
        );
      }
      if (!picked.some((candidate) => candidate?.kind === 'own')) {
        throw badRequest(
          WORLD_CUP_ERROR_CODES.invalidCandidate,
          '우리 회사 상품을 1개 이상 넣어 주세요.',
        );
      }
      const created: CompanyWorldCup = {
        id: createId(),
        title: trimmedTitle,
        description: trimmedDescription,
        roundSize: WORLD_CUP_CANDIDATE_COUNT,
        status: 'open',
        createdAt: now().toISOString(),
        closedAt: null,
        completedCount: 0,
      };
      stored = [
        { worldCup: created, candidateIds: [...candidateIds], winCounts: new Map() },
        ...stored,
      ];
      return { ...created };
    },
    async closeWorldCup(worldCupId: string) {
      await wait(latencyMs);
      const target = findStored(worldCupId);
      // 이미 내린 월드컵은 내린 시각을 바꾸지 않고 그대로 돌려준다(멱등).
      if (target.worldCup.status === 'closed') return { ...target.worldCup };
      const closed: CompanyWorldCup = {
        ...target.worldCup,
        status: 'closed',
        closedAt: now().toISOString(),
      };
      stored = stored.map((entry) =>
        entry.worldCup.id === worldCupId ? { ...entry, worldCup: closed } : entry,
      );
      return { ...closed };
    },
    async getRanking(worldCupId: string) {
      await wait(latencyMs);
      const { worldCup, candidateIds, winCounts } = findStored(worldCupId);
      const known = [...ownCandidates, ...existingCandidates];
      return buildWorldCupRanking(
        candidateIds.map((id) => ({
          id,
          name: known.find((candidate) => candidate.id === id)?.name ?? id,
          imageUrl: '',
        })),
        winCounts,
        worldCup.completedCount,
      );
    },
  };
}
