import { createMockCompanyWorldCupApi } from './companyWorldCupMock';
import type { WorldCupSummary } from './worldCups';

/*
 * 기업 상품 월드컵 만들기(FR-044, ROC-285) 데이터 접근. 소비자 월드컵(worldCups.ts)과 같이 백엔드 API 명세·스키마에 월드컵이 없어
 * 경로·필드가 아직 정해지지 않았다. ADR 2026-11-10-worldcup-mock-first: 화면은 아래 CompanyWorldCupApi 인터페이스만 알고,
 * 지금은 목업 구현(companyWorldCupMock)을 연결한다. 계약이 정해지면 이 파일의 companyWorldCupApi를 실제 /api/v1 호출 구현으로
 * 바꾸고 화면·훅은 고치지 않는다. 월드컵 이벤트는 계약이 정해질 때까지 POST /events로 보내지 않는다.
 *
 * 목업이 정한 규칙(아직 문서에 없는 값. 계약이 정해지면 서버 규칙으로 바꾼다):
 * - 후보는 8개 이상 16개 이하. 우리 회사 진열 중 상품을 1개 이상 넣는다(첫 판이 우리 회사 상품과 기존 상품의 대결이라서).
 * - 대진 크기(roundSize)는 후보 수 이하에서 가장 큰 2의 거듭제곱이다(8~15개 → 8강, 16개 → 16강). 후보가 대진보다 많으면 넘치는 후보는
 *   판마다 무작위로 빠진다.
 * - 기존 상품 후보는 우리 회사 상품을 뺀 장보기 상품이다.
 * - 운영자 승인 없이 등록하면 바로 진행 중이다(Figma 174:4975).
 * - 내린 월드컵은 목록에 "내림"으로 남고 다시 올릴 수 없다(자사 상품 내리기와 같다). 모인 선택 기록은 보관한다.
 */

/** 후보 상품의 구분. own은 우리 회사 진열 중 상품, existing은 기존 상품이다. */
export type CompanyWorldCupCandidateKind = 'own' | 'existing';

/** 월드컵에 넣을 수 있는 상품. 이 기업 본인 화면에서만 쓰므로 구분(own·existing)을 가진다. 회사명은 받지 않는다(BR-003). */
export interface CompanyWorldCupCandidate {
  id: string;
  name: string;
  kind: CompanyWorldCupCandidateKind;
}

/** 월드컵 상태. 등록하면 active, 내리면 closed. closed에서 active로 돌아가는 경로는 없다. */
export type CompanyWorldCupStatus = 'active' | 'closed';

/** 이 기업이 등록한 월드컵 한 건. 소비자 목록 카드(WorldCupSummary)와 같은 필드를 쓰고 기업 화면용 필드를 더한다. */
export interface CompanyWorldCup extends WorldCupSummary {
  organizer: 'company';
  status: CompanyWorldCupStatus;
  /** 등록 시각. ISO 8601 UTC */
  createdAt: string;
  /** 소비자 참여 횟수. 집계 계약이 없어 목업 값이다(새로 등록하면 0). */
  participationCount: number;
}

/** 월드컵 등록 요청. */
export interface CreateCompanyWorldCupInput {
  title: string;
  /** 소개(선택). 없으면 빈 문자열. */
  description: string;
  /** 고른 후보 상품 id. 선택한 순서대로. */
  candidateIds: string[];
}

export interface CompanyWorldCupApi {
  /** 월드컵에 넣을 수 있는 상품: 우리 회사 진열 중 상품과 기존 상품. 없으면 빈 배열. */
  getCandidates: (signal?: AbortSignal) => Promise<CompanyWorldCupCandidate[]>;
  /** 이 기업이 등록한 월드컵(내린 것 포함). 최근 등록 순. 없으면 빈 배열. */
  getMyWorldCups: (signal?: AbortSignal) => Promise<CompanyWorldCup[]>;
  /** 월드컵 등록. 입력이 규칙에 맞지 않으면 400 ApiError. 성공하면 바로 진행 중이다. */
  createWorldCup: (input: CreateCompanyWorldCupInput) => Promise<CompanyWorldCup>;
  /** 월드컵 내리기. 이미 내린 월드컵도 성공이다(멱등). 없는 월드컵은 404 ApiError. */
  closeWorldCup: (worldCupId: string) => Promise<CompanyWorldCup>;
}

/** 지금 화면이 쓰는 구현. 실제 API로 바꿀 때 이 한 줄만 바꾼다. */
export const companyWorldCupApi: CompanyWorldCupApi = createMockCompanyWorldCupApi();
