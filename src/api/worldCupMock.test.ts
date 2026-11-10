import { describe, expect, it } from 'vitest';
import { ApiError } from './apiError';
import { createMockWorldCupApi, shuffle } from './worldCupMock';
import { MOCK_WORLD_CUP_SIZE } from './worldCupMockData';

describe('신상 월드컵 목업 API(ROC-271)', () => {
  const api = createMockWorldCupApi({ latencyMs: 0 });

  it('목록에는 운영진 제작 2개와 기업 등록 1개가 있고 모두 8강이다', async () => {
    const worldCups = await api.getWorldCups();

    expect(worldCups.map((worldCup) => worldCup.organizer)).toEqual([
      'operator',
      'operator',
      'company',
    ]);
    expect(worldCups.every((worldCup) => worldCup.roundSize === MOCK_WORLD_CUP_SIZE)).toBe(true);
  });

  it('월드컵 하나는 서로 다른 후보 8개를 준다', async () => {
    const [summary] = await api.getWorldCups();
    const detail = await api.getWorldCup(summary.id);

    expect(detail.candidates).toHaveLength(MOCK_WORLD_CUP_SIZE);
    expect(new Set(detail.candidates.map((candidate) => candidate.id)).size).toBe(
      MOCK_WORLD_CUP_SIZE,
    );
    // 브랜드·상품 유형 같은 화면에 쓰지 않는 값은 후보에 없다.
    expect(Object.keys(detail.candidates[0]).sort()).toEqual([
      'id',
      'imageUrl',
      'name',
      'price',
      'unitLabel',
    ]);
  });

  it('대진 순서는 요청마다 섞이고 중복 참여를 막지 않는다', async () => {
    const [summary] = await api.getWorldCups();
    const seen = new Set<string>();
    for (let index = 0; index < 8; index += 1) {
      const detail = await api.getWorldCup(summary.id);
      seen.add(detail.candidates.map((candidate) => candidate.id).join(','));
    }

    expect(seen.size).toBeGreaterThan(1);
    await expect(
      api.submitPick({
        worldCupId: summary.id,
        roundSize: 8,
        matchNumber: 1,
        winnerProductId: 'a',
        loserProductId: 'b',
      }),
    ).resolves.toBeUndefined();
  });

  it('없는 월드컵은 404 ApiError', async () => {
    const error = await api.getWorldCup('없는-월드컵').catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
  });

  it('shuffle은 고정 난수에서 같은 순서를 만들고 원본을 바꾸지 않는다', () => {
    const items = [1, 2, 3, 4];

    expect(shuffle(items, () => 0)).toEqual([2, 3, 4, 1]);
    expect(items).toEqual([1, 2, 3, 4]);
  });
});
