import { ApiError } from '../api/apiError';
import {
  FAKE_COMPANY_WORLD_CUP_SEEDS,
  FAKE_EXISTING_CANDIDATES,
  FAKE_OWN_CANDIDATES,
  type FakeCompanyWorldCupSeed,
} from './companyWorldCupFakeData';
import {
  type CompanyWorldCup,
  type CompanyWorldCupApi,
  type CompanyWorldCupCandidate,
  type CreateCompanyWorldCupInput,
} from '../api/companyWorldCups';
import {
  countCodePoints,
  WORLD_CUP_CANDIDATE_COUNT,
  WORLD_CUP_DESCRIPTION_MAX_LENGTH,
  WORLD_CUP_TITLE_MAX_LENGTH,
} from '../api/companyWorldCupRules';
import { buildWorldCupRanking } from './worldCupFakeRanking';

/*
 * 화면 테스트용 가짜 기업 월드컵 API(ADR 2026-11-10-worldcup-mock-first의 목업 구현을 ROC-291에서 이곳으로 옮겼다).
 * 실제 앱은 이 파일을 쓰지 않는다(companyWorldCupApi는 /api/v1을 부른다). src/test/companyWorldCupApi.ts가 companyWorldCupApi 자리에 끼운다.
 * 등록·내리기는 이 구현 인스턴스의 메모리에만 반영된다. 서버 규칙(후보 8개·길이 제한)은 화면 오류 안내 테스트에 쓰려고 같게 흉내 낸다.
 * 소비자 월드컵 가짜(worldCupFake)와는 이어지지 않는다.
 */

/** 기존 상품 후보 한 쪽의 크기. 서버 규칙(companyWorldCups.ts)과 같은 20이다. */
const EXISTING_CANDIDATES_PAGE_SIZE = 20;

/** 실제 요청처럼 로딩 상태가 잠깐 보이게 하는 응답 지연(ms). */
export const FAKE_COMPANY_LATENCY_MS = 200;

interface FakeCompanyWorldCupApiOptions {
  /** 응답 지연(ms). 테스트는 0을 넘긴다. */
  latencyMs?: number;
  /** 처음 등록돼 있는 월드컵과 후보·우승 횟수. 빈 배열이면 "등록한 월드컵 없음" 상태다. */
  initialSeeds?: readonly FakeCompanyWorldCupSeed[];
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
    code: 'WORLD_CUP_NOT_FOUND',
    message: '월드컵을 찾을 수 없어요.',
  });
}

/** 월드컵과 그 후보·우승 횟수. */
interface StoredWorldCup {
  worldCup: CompanyWorldCup;
  candidateIds: readonly string[];
  winCounts: ReadonlyMap<string, number>;
}

function toStored({ worldCup, candidateIds, winCounts }: FakeCompanyWorldCupSeed): StoredWorldCup {
  return {
    worldCup: { ...worldCup },
    candidateIds: [...candidateIds],
    winCounts: new Map(candidateIds.map((id, index) => [id, winCounts[index] ?? 0])),
  };
}

export function createFakeCompanyWorldCupApi({
  latencyMs = FAKE_COMPANY_LATENCY_MS,
  initialSeeds = FAKE_COMPANY_WORLD_CUP_SEEDS,
  ownCandidates = FAKE_OWN_CANDIDATES,
  existingCandidates = FAKE_EXISTING_CANDIDATES,
  now = () => new Date(),
  createId = () => crypto.randomUUID(),
}: FakeCompanyWorldCupApiOptions = {}): CompanyWorldCupApi {
  let stored: StoredWorldCup[] = initialSeeds.map(toStored);

  function findStored(worldCupId: string): StoredWorldCup {
    const target = stored.find(({ worldCup }) => worldCup.id === worldCupId);
    if (!target) throw notFoundError();
    return target;
  }

  return {
    async getOwnCandidates() {
      await wait(latencyMs);
      return ownCandidates.map((candidate) => ({ ...candidate }));
    },
    async getExistingCandidatesPage({ keyword, cursor }) {
      await wait(latencyMs);
      // 서버처럼 상품명 부분 일치(대소문자·공백 무시)로 거르고 20개씩 쪽으로 나눈다. 분류(categoryId)는 가짜가 상품의 분류를 몰라 무시한다.
      const normalized = (keyword ?? '').replace(/\s+/g, '').toLowerCase();
      const matched = existingCandidates.filter(({ name }) =>
        name.replace(/\s+/g, '').toLowerCase().includes(normalized),
      );
      const start = cursor ? Number(cursor) : 0;
      const end = start + EXISTING_CANDIDATES_PAGE_SIZE;
      return {
        items: matched.slice(start, end).map((candidate) => ({ ...candidate })),
        nextCursor: end < matched.length ? String(end) : null,
      };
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
          'WORLD_CUP_CANDIDATE_COUNT',
          `후보는 ${WORLD_CUP_CANDIDATE_COUNT}개를 골라 주세요.`,
        );
      }
      const known = [...ownCandidates, ...existingCandidates];
      const picked = candidateIds.map((id) => known.find((candidate) => candidate.id === id));
      if (new Set(candidateIds).size !== candidateIds.length || picked.includes(undefined)) {
        throw badRequest('INVALID_WORLD_CUP_CANDIDATE', '월드컵에 넣을 수 없는 상품이 있어요.');
      }
      if (!picked.some((candidate) => candidate?.kind === 'own')) {
        throw badRequest('INVALID_WORLD_CUP_CANDIDATE', '우리 회사 상품을 1개 이상 넣어 주세요.');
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
