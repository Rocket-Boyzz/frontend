/** 월드컵 후보 조회 키. 로그아웃·만료하면 clearQueriesOnSignOut이 다른 캐시와 함께 비운다. */
export const COMPANY_WORLD_CUP_CANDIDATES_QUERY_KEY = [
  'company',
  'worldcups',
  'candidates',
] as const;

/** 이 기업이 등록한 월드컵 목록 조회 키. */
export const COMPANY_WORLD_CUPS_QUERY_KEY = ['company', 'worldcups', 'list'] as const;

/** 월드컵 한 건의 우승 랭킹 조회 키. */
export function companyWorldCupRankingQueryKey(worldCupId: string) {
  return ['company', 'worldcups', 'ranking', worldCupId] as const;
}
