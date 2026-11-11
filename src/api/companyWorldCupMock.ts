import { ApiError } from './apiError';
import {
  MOCK_COMPANY_WORLD_CUPS,
  MOCK_EXISTING_CANDIDATES,
  MOCK_OWN_CANDIDATES,
} from './companyWorldCupMockData';
import type {
  CompanyWorldCup,
  CompanyWorldCupApi,
  CompanyWorldCupCandidate,
  CreateCompanyWorldCupInput,
} from './companyWorldCups';
import {
  MAX_WORLD_CUP_CANDIDATES,
  MIN_WORLD_CUP_CANDIDATES,
  roundSizeForCandidateCount,
} from './companyWorldCupRules';

/*
 * 기업 상품 월드컵 목업 구현(ADR 2026-11-10-worldcup-mock-first). 실제 /api/v1은 부르지 않는다.
 * 규칙은 companyWorldCups.ts 머리 주석을 따른다. 등록·내리기는 이 구현 인스턴스의 메모리에만 반영되어 새로고침하면 처음 목록으로 돌아간다.
 * 소비자 "기업 등록" 탭(worldCupMock)과는 아직 이어지지 않는다(범위 밖).
 */

/** 실제 요청처럼 로딩 상태가 잠깐 보이게 하는 응답 지연(ms). */
export const MOCK_COMPANY_LATENCY_MS = 200;

interface MockCompanyWorldCupApiOptions {
  /** 응답 지연(ms). 테스트는 0을 넘긴다. */
  latencyMs?: number;
  /** 처음 등록돼 있는 월드컵. 빈 배열이면 "등록한 월드컵 없음" 상태다. */
  initialWorldCups?: readonly CompanyWorldCup[];
  /** 우리 회사 진열 중 상품. 빈 배열이면 "진열 중인 상품 없음" 상태다. */
  ownCandidates?: readonly CompanyWorldCupCandidate[];
  existingCandidates?: readonly CompanyWorldCupCandidate[];
  /** 등록 시각과 id를 만든다. 테스트가 고정 값을 넘긴다. */
  now?: () => Date;
  createId?: () => string;
}

function wait(latencyMs: number): Promise<void> {
  return latencyMs > 0
    ? new Promise((resolve) => setTimeout(resolve, latencyMs))
    : Promise.resolve();
}

function invalidInputError(message: string): ApiError {
  return new ApiError({ status: 400, code: 'INVALID_INPUT', message });
}

export function createMockCompanyWorldCupApi({
  latencyMs = MOCK_COMPANY_LATENCY_MS,
  initialWorldCups = MOCK_COMPANY_WORLD_CUPS,
  ownCandidates = MOCK_OWN_CANDIDATES,
  existingCandidates = MOCK_EXISTING_CANDIDATES,
  now = () => new Date(),
  createId = () => crypto.randomUUID(),
}: MockCompanyWorldCupApiOptions = {}): CompanyWorldCupApi {
  let worldCups: CompanyWorldCup[] = initialWorldCups.map((cup) => ({ ...cup }));

  return {
    async getCandidates() {
      await wait(latencyMs);
      return [...ownCandidates, ...existingCandidates].map((candidate) => ({ ...candidate }));
    },
    async getMyWorldCups() {
      await wait(latencyMs);
      return worldCups.map((cup) => ({ ...cup }));
    },
    async createWorldCup({ title, description, candidateIds }: CreateCompanyWorldCupInput) {
      await wait(latencyMs);
      const trimmedTitle = title.trim();
      if (!trimmedTitle) throw invalidInputError('월드컵 제목을 입력해 주세요.');
      const known = [...ownCandidates, ...existingCandidates];
      const picked = candidateIds.map((id) => known.find((candidate) => candidate.id === id));
      if (new Set(candidateIds).size !== candidateIds.length || picked.includes(undefined)) {
        throw invalidInputError('월드컵에 넣을 수 없는 상품이 있어요.');
      }
      if (
        candidateIds.length < MIN_WORLD_CUP_CANDIDATES ||
        candidateIds.length > MAX_WORLD_CUP_CANDIDATES
      ) {
        throw invalidInputError(
          `후보는 ${MIN_WORLD_CUP_CANDIDATES}개 이상 ${MAX_WORLD_CUP_CANDIDATES}개 이하로 골라 주세요.`,
        );
      }
      if (!picked.some((candidate) => candidate?.kind === 'own')) {
        throw invalidInputError('우리 회사 상품을 1개 이상 넣어 주세요.');
      }
      const created: CompanyWorldCup = {
        id: createId(),
        title: trimmedTitle,
        description: description.trim(),
        organizer: 'company',
        roundSize: roundSizeForCandidateCount(candidateIds.length),
        status: 'active',
        createdAt: now().toISOString(),
        participationCount: 0,
      };
      worldCups = [created, ...worldCups];
      return { ...created };
    },
    async closeWorldCup(worldCupId: string) {
      await wait(latencyMs);
      const target = worldCups.find((cup) => cup.id === worldCupId);
      if (!target) {
        throw new ApiError({
          status: 404,
          code: 'WORLDCUP_NOT_FOUND',
          message: '월드컵을 찾을 수 없어요.',
        });
      }
      const closed: CompanyWorldCup = { ...target, status: 'closed' };
      worldCups = worldCups.map((cup) => (cup.id === worldCupId ? closed : cup));
      return { ...closed };
    },
  };
}
