import { vi } from 'vitest';
import { createFakeCompanyWorldCupApi } from './companyWorldCupFake';
import { companyWorldCupApi, type CompanyWorldCupApi } from '../api/companyWorldCups';

type MockOptions = NonNullable<Parameters<typeof createFakeCompanyWorldCupApi>[0]>;

/**
 * 화면이 쓰는 companyWorldCupApi를 지연 없는 가짜 구현(또는 일부만 바꾼 구현)으로 바꾼다. 테스트가 끝나면 vi.restoreAllMocks로 되돌린다.
 * 화면 테스트는 응답 모양이 아니라 화면 동작을 보므로 HTTP 가짜 서버(mockApi) 대신 인터페이스 자리에서 바꾼다.
 * 실제 HTTP 호출·응답 확인은 src/api/companyWorldCups.test.ts가 한다.
 */
export function stubCompanyWorldCupApi(
  options: MockOptions = {},
  overrides: Partial<CompanyWorldCupApi> = {},
) {
  const base = createFakeCompanyWorldCupApi({
    latencyMs: 0,
    now: () => new Date('2026-11-11T03:00:00Z'),
    ...options,
  });
  const api: CompanyWorldCupApi = { ...base, ...overrides };
  return {
    getOwnCandidates: vi
      .spyOn(companyWorldCupApi, 'getOwnCandidates')
      .mockImplementation(api.getOwnCandidates),
    getExistingCandidatesPage: vi
      .spyOn(companyWorldCupApi, 'getExistingCandidatesPage')
      .mockImplementation(api.getExistingCandidatesPage),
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
