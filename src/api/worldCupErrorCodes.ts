/**
 * 상품 월드컵 API 오류 코드(공통 ADR-070). 화면은 서버 message를 그대로 보이고, 코드별 문구를 따로 두지 않는다.
 * 서버(backend)가 이 코드로 응답하고, 화면 테스트용 가짜 구현(src/test)도 같은 코드를 던진다.
 */
export const WORLD_CUP_ERROR_CODES = {
  /** 후보가 정확히 8개가 아님(400). */
  candidateCount: 'WORLD_CUP_CANDIDATE_COUNT',
  /** 허용되지 않는 후보·중복 후보·자사 테스트 상품 0개(400). */
  invalidCandidate: 'INVALID_WORLD_CUP_CANDIDATE',
  /** 없거나 내린 월드컵(404). */
  notFound: 'WORLD_CUP_NOT_FOUND',
  /** 내린 월드컵에 결과를 보냄(409). */
  closed: 'WORLD_CUP_CLOSED',
} as const;
