/** 우리 회사 테스트 상품 후보 조회 키. 로그아웃·만료하면 clearQueriesOnSignOut이 다른 캐시와 함께 비운다. */
export const COMPANY_WORLD_CUP_OWN_CANDIDATES_QUERY_KEY = [
  'company',
  'worldcups',
  'candidates',
  'own',
] as const;

/** 기존 상품 후보 조회 키. 검색어·분류가 바뀌면 다른 키라 처음 쪽부터 다시 받는다. */
export function companyWorldCupExistingCandidatesQueryKey(
  keyword: string,
  categoryId: number | null,
) {
  return ['company', 'worldcups', 'candidates', 'existing', { keyword, categoryId }] as const;
}

/** 이 기업이 등록한 월드컵 목록 조회 키. */
export const COMPANY_WORLD_CUPS_QUERY_KEY = ['company', 'worldcups', 'list'] as const;

/** 월드컵 한 건의 우승 랭킹 조회 키. */
export function companyWorldCupRankingQueryKey(worldCupId: string) {
  return ['company', 'worldcups', 'ranking', worldCupId] as const;
}
