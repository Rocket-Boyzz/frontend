import { vi } from 'vitest';
import { createFakeWorldCupApi } from './worldCupFake';
import { worldCupApi, type WorldCupApi } from '../api/worldCups';

/**
 * 화면이 쓰는 worldCupApi를 지연 없는 가짜 구현(또는 일부만 바꾼 구현)으로 바꾼다. 테스트가 끝나면 vi.restoreAllMocks로 되돌린다.
 * 화면 테스트는 응답 모양이 아니라 화면 동작을 보므로 HTTP 가짜 서버(mockApi) 대신 인터페이스 자리에서 바꾼다.
 * 실제 HTTP 호출·응답 확인은 src/api/worldCups.test.ts가 한다.
 */
export function stubWorldCupApi(overrides: Partial<WorldCupApi> = {}, random?: () => number) {
  const base = createFakeWorldCupApi({ latencyMs: 0, random });
  const api: WorldCupApi = { ...base, ...overrides };
  return {
    getWorldCups: vi.spyOn(worldCupApi, 'getWorldCups').mockImplementation(api.getWorldCups),
    getWorldCup: vi.spyOn(worldCupApi, 'getWorldCup').mockImplementation(api.getWorldCup),
    submitResult: vi.spyOn(worldCupApi, 'submitResult').mockImplementation(api.submitResult),
    getRanking: vi.spyOn(worldCupApi, 'getRanking').mockImplementation(api.getRanking),
  };
}
