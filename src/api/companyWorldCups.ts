import { createMockCompanyWorldCupApi } from './companyWorldCupMock';
import type { WorldCupRanking, WorldCupSummary } from './worldCups';

/*
 * 기업 상품 월드컵(FR-044, ROC-285) 데이터 접근. 공통 ADR-070(제안)이 API 계약을 정했지만 백엔드가 아직 없어(ROC-286~291),
 * ADR 2026-11-10-worldcup-mock-first대로 화면은 아래 CompanyWorldCupApi 인터페이스만 알고 지금은 목업 구현(companyWorldCupMock)을 연결한다.
 * 실제 API로 바꿀 때 이 파일의 companyWorldCupApi를 /api/v1 호출 구현으로 바꾸고 화면·훅은 고치지 않는다.
 * 월드컵 이벤트는 POST /events로 보내지 않는다.
 *
 * 실제 API와의 대응(ADR-070):
 *   getCandidates   GET  /company/world-cup-candidates
 *   getMyWorldCups  GET  /company/world-cups
 *   createWorldCup  POST /company/world-cups   (Idempotency-Key)
 *   closeWorldCup   POST /company/world-cups/{worldCupId}/close
 *   getRanking      GET  /company/world-cups/{worldCupId}/ranking
 *
 * 목업이 따르는 규칙(ADR-070, frontend ADR 2026-11-11-company-worldcup-mock-rules 중 바뀐 부분 반영):
 * - 후보는 정확히 8개(8강 고정). 자사 진열 테스트 상품을 1개 이상 넣고, 나머지는 진열 중인 기존 상품이다. 카테고리 제한은 없다.
 * - 제목 30자·소개 40자까지(앞뒤 공백 제외, 공백 포함, 코드 포인트 단위).
 * - 운영자 승인 없이 등록하면 바로 open이다. 내리면 closed가 되고 다시 올릴 수 없다. 모인 결과는 보관하고 랭킹에 포함한다.
 */

/** 후보 상품의 구분. own은 우리 회사 진열 중 테스트 상품, existing은 진열 중 기존 상품이다. */
export type CompanyWorldCupCandidateKind = 'own' | 'existing';

/** 월드컵에 넣을 수 있는 상품. 이 기업 본인 화면에서만 쓰므로 구분(own·existing)을 가진다. 회사명은 받지 않는다(BR-003). */
export interface CompanyWorldCupCandidate {
  id: string;
  name: string;
  kind: CompanyWorldCupCandidateKind;
}

/** 월드컵 상태. 등록하면 open, 내리면 closed. closed에서 open으로 돌아가는 경로는 없다. */
export type CompanyWorldCupStatus = 'open' | 'closed';

/** 이 기업이 등록한 월드컵 한 건. 소비자 목록 카드(WorldCupSummary)와 같은 필드를 쓰고 기업 화면용 필드를 더한다. */
export interface CompanyWorldCup extends WorldCupSummary {
  status: CompanyWorldCupStatus;
  /** 등록 시각. ISO 8601 UTC */
  createdAt: string;
  /** 내린 시각. 진행 중이면 null. ISO 8601 UTC */
  closedAt: string | null;
  /** 완료된 판 수(소비자가 결승까지 마친 수). 새로 등록하면 0이다. */
  completedCount: number;
}

/** 월드컵 등록 요청. */
export interface CreateCompanyWorldCupInput {
  title: string;
  /** 소개(선택). 없으면 빈 문자열. */
  description: string;
  /** 고른 후보 상품 id. 정확히 8개, 선택한 순서대로. */
  candidateIds: string[];
}

export interface CompanyWorldCupApi {
  /** 월드컵에 넣을 수 있는 상품: 우리 회사 진열 중 테스트 상품과 진열 중 기존 상품. 없으면 빈 배열. */
  getCandidates: (signal?: AbortSignal) => Promise<CompanyWorldCupCandidate[]>;
  /** 이 기업이 등록한 월드컵(내린 것 포함). 최근 등록 순. 없으면 빈 배열. */
  getMyWorldCups: (signal?: AbortSignal) => Promise<CompanyWorldCup[]>;
  /**
   * 월드컵 등록. 후보가 8개가 아니면 400 WORLD_CUP_CANDIDATE_COUNT, 허용되지 않는 후보·중복 후보·자사 테스트 상품 0개는
   * 400 INVALID_WORLD_CUP_CANDIDATE, 제목·소개가 비었거나 길면 400 INVALID_INPUT ApiError. 성공하면 바로 open이다.
   */
  createWorldCup: (input: CreateCompanyWorldCupInput) => Promise<CompanyWorldCup>;
  /** 월드컵 내리기. 이미 내린 월드컵도 성공이다(멱등). 없는 월드컵은 404 WORLD_CUP_NOT_FOUND ApiError. */
  closeWorldCup: (worldCupId: string) => Promise<CompanyWorldCup>;
  /** 이 기업 월드컵의 우승 랭킹(내린 월드컵 포함). 소비자 랭킹과 같은 모양이다. 없는 월드컵은 404 WORLD_CUP_NOT_FOUND ApiError. */
  getRanking: (worldCupId: string, signal?: AbortSignal) => Promise<WorldCupRanking>;
}

/** 지금 화면이 쓰는 구현. 실제 API로 바꿀 때 이 한 줄만 바꾼다. */
export const companyWorldCupApi: CompanyWorldCupApi = createMockCompanyWorldCupApi();
