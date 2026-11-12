import { toApiError, unexpectedResponseError } from './apiError';
import { getJson, postJson } from './client';
import { collectCursorPages, type CursorPage, parseCursorPage } from './cursorPages';
import { WORLD_CUP_CANDIDATE_COUNT } from './companyWorldCupRules';
import { createIdempotencyKey, IDEMPOTENCY_KEY_HEADER, isResultUnknown } from './idempotency';
import { isCount, isNonEmptyString, isRecord } from './metricsGuards';
import { parseWorldCupRanking, type WorldCupRanking, type WorldCupSummary } from './worldCups';

/*
 * 기업 상품 월드컵(FR-044, ROC-285) 데이터 접근(공통 ADR-070 제안, backend develop의 ADR company-world-cup-api·world-cup-ranking-api 기준).
 * 화면은 아래 CompanyWorldCupApi 인터페이스만 알고, companyWorldCupApi는 /api/v1을 부르는 실제 구현이다
 * (ROC-291. 이전 목업은 src/test/companyWorldCupFake.ts로 옮겨 화면 테스트만 쓴다). 월드컵 이벤트는 POST /events로 보내지 않는다.
 * 기업만 부를 수 있고, 정지 기업은 후보·목록·등록·랭킹이 403 ACCOUNT_SUSPENDED다(내리기만 허용).
 *
 *   getOwnCandidates / getExistingCandidatesPage   GET /company/world-cup-candidates?type=upcoming|existing&size&cursor&keyword&categoryId
 *     type이 필수라 따로 받는다. 우리 회사 테스트 상품(upcoming)은 적어서 전부, 기존 상품(existing, 약 400개)은 검색·분류로 좁혀 20개씩 쪽으로 받는다.
 *   getMyWorldCups  GET  /company/world-cups?size&cursor
 *   createWorldCup  POST /company/world-cups   (Idempotency-Key) 201
 *   closeWorldCup   POST /company/world-cups/{worldCupId}/close   200. 이미 내린 월드컵도 200
 *   getRanking      GET  /company/world-cups/{worldCupId}/ranking   내린 월드컵도 볼 수 있다. 남의 월드컵은 403 FORBIDDEN_COMPANY
 *
 * 서버가 지키는 규칙(ADR-070, 화면의 안내와 같다):
 * - 후보는 정확히 8개(8강 고정). 자사 진열 테스트 상품을 1개 이상 넣고, 나머지는 진열 중인 기존 상품이다. 카테고리 제한은 없다.
 * - 제목 30자·소개 40자까지(앞뒤 공백 제외, 공백 포함, 코드 포인트 단위).
 * - 운영자 승인 없이 등록하면 바로 open이다. 내리면 closed가 되고 다시 올릴 수 없다. 모인 결과는 보관하고 랭킹에 포함한다.
 * 4xx 오류 문구는 서버 message를 그대로 화면에 보인다(getApiErrorMessage):
 * WORLD_CUP_CANDIDATE_COUNT·INVALID_WORLD_CUP_CANDIDATE(400, details.reason·productIds), WORLD_CUP_NOT_FOUND(404).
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

/** 기존 상품 후보 조회 조건. 값이 있는 것만 서버에 보낸다. */
export interface ExistingCandidatesQuery {
  keyword?: string;
  categoryId?: number;
  cursor?: string;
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
  /** 월드컵에 넣을 수 있는 우리 회사 진열 중 테스트 상품 전체(수가 적다). 없으면 빈 배열. */
  getOwnCandidates: (signal?: AbortSignal) => Promise<CompanyWorldCupCandidate[]>;
  /**
   * 진열 중 기존 상품 후보 한 쪽(약 400개라 검색·분류로 좁히고 쪽 단위로 받는다). keyword는 상품명 부분 일치(50자 이하),
   * categoryId는 분류로 거른다(backend ROC-312 병합 전에는 서버가 몰라 무시한다). cursor는 이전 쪽의 nextCursor이고 첫 쪽은 비운다.
   */
  getExistingCandidatesPage: (
    query: ExistingCandidatesQuery,
    signal?: AbortSignal,
  ) => Promise<CursorPage<CompanyWorldCupCandidate>>;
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

const COMPANY_WORLD_CUPS_PATH = '/company/world-cups';
const COMPANY_WORLD_CUP_CANDIDATES_PATH = '/company/world-cup-candidates';

/** 내 월드컵·우리 회사 상품을 모두 받을 때 한 쪽의 크기(서버 허용 1~100). */
const ALL_PAGES_SIZE = 100;
/** 기존 상품 후보 한 쪽의 크기. 처음에는 이만큼만 보이고 "더 보기"로 이어 받는다. */
const EXISTING_CANDIDATES_PAGE_SIZE = 20;
/** 내 월드컵을 모두 받을 때의 쪽 수 한도. 넘도록 끝나지 않으면 형식 오류로 본다. */
const MY_WORLD_CUPS_PAGE_LIMIT = 50;
/** 우리 회사 테스트 상품을 모두 받을 때의 쪽 수 한도. */
const OWN_CANDIDATES_PAGE_LIMIT = 50;

const CREATE_KEY_PREFIX = 'world-cup';

type CandidateType = 'upcoming' | 'existing';

function candidatesPath(
  type: CandidateType,
  size: number,
  { keyword, categoryId, cursor }: ExistingCandidatesQuery,
): string {
  const params = new URLSearchParams({ type, size: String(size) });
  if (keyword) params.set('keyword', keyword);
  if (categoryId !== undefined) params.set('categoryId', String(categoryId));
  if (cursor) params.set('cursor', cursor);
  return `${COMPANY_WORLD_CUP_CANDIDATES_PATH}?${params.toString()}`;
}

function listPath(cursor: string | undefined): string {
  const params = new URLSearchParams({ size: String(ALL_PAGES_SIZE) });
  if (cursor) params.set('cursor', cursor);
  return `${COMPANY_WORLD_CUPS_PATH}?${params.toString()}`;
}

function worldCupPath(worldCupId: string): string {
  return `${COMPANY_WORLD_CUPS_PATH}/${encodeURIComponent(worldCupId)}`;
}

/** 후보 조회 항목. 가격·이미지·상품 유형(productType)은 이 화면이 쓰지 않아 가져오지 않는다. 종류는 어느 type으로 받았는지로 정한다. */
function readCandidate(
  kind: CompanyWorldCupCandidateKind,
): (value: unknown) => CompanyWorldCupCandidate | null {
  return (value) =>
    isRecord(value) && isNonEmptyString(value.id) && typeof value.name === 'string'
      ? { id: value.id, name: value.name, kind }
      : null;
}

function getCandidatesPage(
  type: CandidateType,
  kind: CompanyWorldCupCandidateKind,
  size: number,
  query: ExistingCandidatesQuery,
  signal?: AbortSignal,
): Promise<CursorPage<CompanyWorldCupCandidate>> {
  return getJson(
    candidatesPath(type, size, query),
    (data, status) => parseCursorPage(data, status, readCandidate(kind)),
    { signal },
  );
}

function readCompanyWorldCup(value: unknown): CompanyWorldCup | null {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value.id) ||
    typeof value.title !== 'string' ||
    (value.description !== null && typeof value.description !== 'string') ||
    (value.status !== 'open' && value.status !== 'closed') ||
    !isNonEmptyString(value.createdAt) ||
    (value.closedAt !== null && !isNonEmptyString(value.closedAt)) ||
    !isCount(value.completedCount)
  ) {
    return null;
  }
  return {
    id: value.id,
    title: value.title,
    description: value.description ?? '',
    // 기업 응답에는 roundSize가 없다. 8강 고정이라 후보 수와 같다(ADR-070 결정 4).
    roundSize: WORLD_CUP_CANDIDATE_COUNT,
    status: value.status,
    createdAt: value.createdAt,
    closedAt: value.closedAt,
    completedCount: value.completedCount,
  };
}

function parseCompanyWorldCup(data: unknown, status: number): CompanyWorldCup {
  const worldCup = readCompanyWorldCup(data);
  if (!worldCup) throw unexpectedResponseError(status);
  return worldCup;
}

/** 서버가 같은 요청으로 보는 입력의 지문. 서버는 제목·소개의 앞뒤 공백을 지우고, 후보는 순서를 무시하고 소문자 uuid로 비교한다. */
function toFingerprint({ title, description, candidateIds }: CreateCompanyWorldCupInput): string {
  return JSON.stringify([
    title.trim(),
    description.trim(),
    candidateIds.map((id) => id.toLowerCase()).sort(),
  ]);
}

/**
 * 등록 요청의 Idempotency-Key를 관리한다. 키는 메모리에만 둔다(새로고침하면 새 시도다).
 * - 새 등록(처음, 성공 뒤, 업무 오류 4xx 뒤)은 새 키를 만든다.
 * - 서버가 처리했는지 모를 때(연결 실패·시간 초과·5xx·2xx인데 본문 모양이 틀림)는 키를 남겨, 같은 내용으로 다시 보내면 같은 키를 쓴다.
 *   롤백됐으면 다시 실행하고 커밋됐으면 처음 결과를 돌려받아 같은 월드컵이 둘 생기지 않는다(isResultUnknown, 가상 주문·진열 요청과 같다).
 * - 내용을 바꿔 보내면 다른 요청이므로 새 키를 쓴다.
 * 화면과 훅은 키를 모른다. 같은 내용으로 다시 누르면 이 함수가 알아서 같은 키를 고른다.
 */
function createWorldCupAttempts(): CompanyWorldCupApi['createWorldCup'] {
  let pending: { fingerprint: string; key: string } | null = null;

  return async (input) => {
    const fingerprint = toFingerprint(input);
    // 보내기 전에 대기 상태를 먼저 기록한다. 첫 요청이 끝나기 전에 겹쳐 부른 같은 내용의 호출도 같은 키를 쓴다.
    const attempt =
      pending?.fingerprint === fingerprint
        ? pending
        : { fingerprint, key: createIdempotencyKey(CREATE_KEY_PREFIX) };
    pending = attempt;
    const title = input.title.trim();
    const description = input.description.trim();
    try {
      const created = await postJson(
        COMPANY_WORLD_CUPS_PATH,
        // 소개는 선택이라 비었으면 보내지 않는다(서버는 없음·null·공백뿐을 같게 본다).
        { title, ...(description && { description }), productIds: input.candidateIds },
        parseCompanyWorldCup,
        { headers: { [IDEMPOTENCY_KEY_HEADER]: attempt.key } },
      );
      // 확정된 결과(성공·업무 오류)에서만 비운다. 그 사이 다른 내용의 대기 상태로 바뀌었으면 건드리지 않는다.
      if (pending === attempt) pending = null;
      return created;
    } catch (error) {
      if (pending === attempt && !isResultUnknown(toApiError(error))) pending = null;
      throw error;
    }
  };
}

/** 지금 화면이 쓰는 구현. /api/v1 기업 월드컵 API를 부른다. 실패하면 ApiError를 던진다. */
export const companyWorldCupApi: CompanyWorldCupApi = {
  getOwnCandidates: (signal) =>
    collectCursorPages(
      (cursor, pageSignal) =>
        getCandidatesPage('upcoming', 'own', ALL_PAGES_SIZE, { cursor }, pageSignal),
      OWN_CANDIDATES_PAGE_LIMIT,
      signal,
    ),
  getExistingCandidatesPage: (query, signal) =>
    getCandidatesPage('existing', 'existing', EXISTING_CANDIDATES_PAGE_SIZE, query, signal),
  getMyWorldCups: (signal) =>
    collectCursorPages(
      (cursor, pageSignal) =>
        getJson(
          listPath(cursor),
          (data, status) => parseCursorPage(data, status, readCompanyWorldCup),
          { signal: pageSignal },
        ),
      MY_WORLD_CUPS_PAGE_LIMIT,
      signal,
    ),
  createWorldCup: createWorldCupAttempts(),
  closeWorldCup: (worldCupId) =>
    postJson(`${worldCupPath(worldCupId)}/close`, undefined, parseCompanyWorldCup),
  getRanking: (worldCupId, signal) =>
    getJson(`${worldCupPath(worldCupId)}/ranking`, parseWorldCupRanking, { signal }),
};
