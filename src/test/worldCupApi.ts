import { vi } from 'vitest';
import { createMockWorldCupApi } from '../api/worldCupMock';
import { worldCupApi, type WorldCupApi } from '../api/worldCups';

/**
 * 화면이 쓰는 worldCupApi를 지연 없는 목업(또는 일부만 바꾼 구현)으로 바꾼다. 테스트가 끝나면 vi.restoreAllMocks로 되돌린다.
 * 월드컵은 아직 실제 API가 없어(ADR 2026-11-10-worldcup-mock-first) HTTP 가짜 서버(mockApi) 대신 인터페이스 자리에서 바꾼다.
 */
export function stubWorldCupApi(overrides: Partial<WorldCupApi> = {}, random?: () => number) {
  const base = createMockWorldCupApi({ latencyMs: 0, random });
  const api: WorldCupApi = { ...base, ...overrides };
  return {
    getWorldCups: vi.spyOn(worldCupApi, 'getWorldCups').mockImplementation(api.getWorldCups),
    getWorldCup: vi.spyOn(worldCupApi, 'getWorldCup').mockImplementation(api.getWorldCup),
    submitResult: vi.spyOn(worldCupApi, 'submitResult').mockImplementation(api.submitResult),
    getRanking: vi.spyOn(worldCupApi, 'getRanking').mockImplementation(api.getRanking),
  };
}
