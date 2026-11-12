import { vi } from 'vitest';
import { createMockCompanyWorldCupApi } from '../api/companyWorldCupMock';
import { companyWorldCupApi, type CompanyWorldCupApi } from '../api/companyWorldCups';

type MockOptions = NonNullable<Parameters<typeof createMockCompanyWorldCupApi>[0]>;

/**
 * 화면이 쓰는 companyWorldCupApi를 지연 없는 목업(또는 일부만 바꾼 구현)으로 바꾼다. 테스트가 끝나면 vi.restoreAllMocks로 되돌린다.
 * 월드컵은 아직 실제 API가 없어(ADR 2026-11-10-worldcup-mock-first) HTTP 가짜 서버(mockApi) 대신 인터페이스 자리에서 바꾼다.
 */
export function stubCompanyWorldCupApi(
  options: MockOptions = {},
  overrides: Partial<CompanyWorldCupApi> = {},
) {
  const base = createMockCompanyWorldCupApi({
    latencyMs: 0,
    now: () => new Date('2026-11-11T03:00:00Z'),
    ...options,
  });
  const api: CompanyWorldCupApi = { ...base, ...overrides };
  return {
    getCandidates: vi
      .spyOn(companyWorldCupApi, 'getCandidates')
      .mockImplementation(api.getCandidates),
    getMyWorldCups: vi
      .spyOn(companyWorldCupApi, 'getMyWorldCups')
      .mockImplementation(api.getMyWorldCups),
    createWorldCup: vi
      .spyOn(companyWorldCupApi, 'createWorldCup')
      .mockImplementation(api.createWorldCup),
    closeWorldCup: vi
      .spyOn(companyWorldCupApi, 'closeWorldCup')
      .mockImplementation(api.closeWorldCup),
    getRanking: vi.spyOn(companyWorldCupApi, 'getRanking').mockImplementation(api.getRanking),
  };
}
