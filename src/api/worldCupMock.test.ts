import { describe, expect, it } from 'vitest';
import { ApiError } from './apiError';
import { WORLD_CUP_ERROR_CODES } from './worldCupErrorCodes';
import { createMockWorldCupApi, shuffle } from './worldCupMock';
import { MOCK_WORLD_CUP_SIZE } from './worldCupMockData';
import type { WorldCupResult } from './worldCups';

/*
 * TC 시나리오 없음: ROC-271·ROC-297 — 소비자는 진행 중인 월드컵 목록과 후보 8개 대진을 받고, 결승까지 마친 판의 우승 결과 1건을 보내면
 * 월드컵의 우승 랭킹에 반영된다. 규칙은 공통 ADR-070이다.
 */

function resultOf(id: string, winnerProductId: string): WorldCupResult {
  return { id, winnerProductId, occurredAt: '2026-11-12T01:00:00Z' };
}

describe('상품 월드컵 목업 API(ROC-271)', () => {
  const api = createMockWorldCupApi({ latencyMs: 0 });

  it('목록은 만든 쪽(organizer) 없이 월드컵 3개를 주고 모두 8강이다', async () => {
    const worldCups = await api.getWorldCups();

    expect(worldCups).toHaveLength(3);
    expect(worldCups.every((worldCup) => worldCup.roundSize === MOCK_WORLD_CUP_SIZE)).toBe(true);
    expect(Object.keys(worldCups[0]).sort()).toEqual(['description', 'id', 'roundSize', 'title']);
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

  it('대진 순서는 요청마다 섞이고 같은 소비자의 반복 참여를 막지 않는다', async () => {
    const [summary] = await api.getWorldCups();
    const seen = new Set<string>();
    for (let index = 0; index < 8; index += 1) {
      const detail = await api.getWorldCup(summary.id);
      seen.add(detail.candidates.map((candidate) => candidate.id).join(','));
    }

    expect(seen.size).toBeGreaterThan(1);
    const { candidates } = await api.getWorldCup(summary.id);
    await expect(api.submitResult(summary.id, resultOf('r-1', candidates[0].id))).resolves.toEqual({
      saved: ['r-1'],
      duplicates: [],
    });
    await expect(api.submitResult(summary.id, resultOf('r-2', candidates[0].id))).resolves.toEqual({
      saved: ['r-2'],
      duplicates: [],
    });
  });

  it('없는 월드컵은 404 WORLD_CUP_NOT_FOUND ApiError', async () => {
    const error = await api.getWorldCup('없는-월드컵').catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 404, code: WORLD_CUP_ERROR_CODES.notFound });
  });

  it('shuffle은 고정 난수에서 같은 순서를 만들고 원본을 바꾸지 않는다', () => {
    const items = [1, 2, 3, 4];

    expect(shuffle(items, () => 0)).toEqual([2, 3, 4, 1]);
    expect(items).toEqual([1, 2, 3, 4]);
  });
});

describe('상품 월드컵 목업 API 우승 결과와 랭킹(ROC-297)', () => {
  it('랭킹은 후보 8개를 모두(0회 포함) 우승 횟수 내림차순, 같으면 이름 순으로 준다', async () => {
    const api = createMockWorldCupApi({ latencyMs: 0 });
    const [first] = await api.getWorldCups();

    const ranking = await api.getRanking(first.id);

    expect(ranking.completedCount).toBe(24);
    expect(ranking.items).toHaveLength(8);
    expect(
      ranking.items.map(({ rank, product, winCount, winRate }) => [
        rank,
        product.name,
        winCount,
        winRate,
      ]),
    ).toEqual([
      [1, '콜라향 제로 탄산수', 7, 29.2],
      [2, '떡갈비 냉동 김밥', 5, 20.8],
      [3, '불향 마라 비빔면', 4, 16.7],
      [4, '얼큰라면 멀티팩', 3, 12.5],
      [5, '짜장 비빔면', 3, 12.5],
      [6, '버터꿀 감자칩', 2, 8.3],
      [7, '버터풍미 오징어채', 0, 0],
      [8, '참치마요 컵밥', 0, 0],
    ]);
  });

  it('우승 결과를 보내면 그 상품의 우승 횟수와 완료된 판 수가 하나씩 늘고 비율이 다시 계산된다', async () => {
    const api = createMockWorldCupApi({ latencyMs: 0 });
    const [first] = await api.getWorldCups();
    const { candidates } = await api.getWorldCup(first.id);
    const winner = candidates.find(({ name }) => name === '참치마요 컵밥');
    if (!winner) throw new Error('목업 후보에 참치마요 컵밥이 없다');

    await api.submitResult(first.id, resultOf('r-1', winner.id));
    const ranking = await api.getRanking(first.id);

    expect(ranking.completedCount).toBe(25);
    const entry = ranking.items.find(({ product }) => product.id === winner.id);
    expect(entry).toMatchObject({ winCount: 1, winRate: 4 });
    expect(ranking.items.find(({ rank }) => rank === 1)?.winRate).toBe(28);
  });

  it('같은 결과 id를 또 보내면 한 번만 세고 duplicates로 돌려준다', async () => {
    const api = createMockWorldCupApi({ latencyMs: 0 });
    const [first] = await api.getWorldCups();
    const { candidates } = await api.getWorldCup(first.id);

    await api.submitResult(first.id, resultOf('r-1', candidates[0].id));
    const again = await api.submitResult(first.id, resultOf('r-1', candidates[0].id));

    expect(again).toEqual({ saved: [], duplicates: ['r-1'] });
    expect((await api.getRanking(first.id)).completedCount).toBe(25);
  });

  it('후보가 아닌 상품은 400 INVALID_INPUT, 없는 월드컵은 404 WORLD_CUP_NOT_FOUND로 거절한다', async () => {
    const api = createMockWorldCupApi({ latencyMs: 0 });
    const [first] = await api.getWorldCups();

    await expect(
      api.submitResult(first.id, resultOf('r-1', 'not-candidate')),
    ).rejects.toMatchObject({ status: 400, code: 'INVALID_INPUT' });
    await expect(api.submitResult('none', resultOf('r-2', 'x'))).rejects.toMatchObject({
      status: 404,
      code: WORLD_CUP_ERROR_CODES.notFound,
    });
    await expect(api.getRanking('none')).rejects.toMatchObject({
      status: 404,
      code: WORLD_CUP_ERROR_CODES.notFound,
    });
  });

  it('한 판도 끝나지 않은 월드컵의 랭킹은 완료 0판에 후보 8개를 0회·0%로 보인다', async () => {
    const api = createMockWorldCupApi({ latencyMs: 0 });
    const worldCups = await api.getWorldCups();

    const ranking = await api.getRanking(worldCups[2].id);

    expect(ranking.completedCount).toBe(0);
    expect(ranking.items).toHaveLength(8);
    expect(ranking.items.every(({ winCount, winRate }) => winCount === 0 && winRate === 0)).toBe(
      true,
    );
  });

  it('랭킹 상품에는 이름·이미지 주소 말고 브랜드·회사명·상품 유형이 없다(BR-003)', async () => {
    const api = createMockWorldCupApi({ latencyMs: 0 });
    const [first] = await api.getWorldCups();

    const [top] = (await api.getRanking(first.id)).items;

    expect(Object.keys(top.product).sort()).toEqual(['id', 'imageUrl', 'name']);
  });
});
