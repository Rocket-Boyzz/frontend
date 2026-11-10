import { describe, expect, it } from 'vitest';
import type { WorldCupCandidate } from '../../api/worldCups';
import {
  currentMatch,
  isPlayableBracketSize,
  matchCount,
  pickWinner,
  roundLabel,
  startGame,
  type WorldCupGame,
} from './worldCupGame';

function makeCandidates(count: number): WorldCupCandidate[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `p${index + 1}`,
    name: `상품 ${index + 1}`,
    price: 1000 * (index + 1),
    unitLabel: '1개',
    imageUrl: '',
  }));
}

/** 매 경기 앞쪽 후보(첫째)를 고른다. */
function playAlwaysFirst(game: WorldCupGame): WorldCupGame {
  let current = game;
  for (let guard = 0; guard < 100 && !current.champion; guard += 1) {
    const match = currentMatch(current);
    if (!match) break;
    current = pickWinner(current, match[0].id);
  }
  return current;
}

describe('월드컵 진행(ROC-271)', () => {
  it('후보 8개로 시작하면 8강 첫 경기는 앞의 두 후보다', () => {
    const game = startGame(makeCandidates(8));

    expect(game.round).toHaveLength(8);
    expect(matchCount(game)).toBe(4);
    expect(currentMatch(game)?.map((candidate) => candidate.id)).toEqual(['p1', 'p2']);
    expect(game.champion).toBeNull();
  });

  it('고른 후보는 다음 라운드로 올라가고, 라운드의 마지막 경기 뒤에 라운드가 바뀐다', () => {
    let game = startGame(makeCandidates(8));
    // 8강: 각 경기에서 둘째 후보를 고른다 → 4강 후보는 p2·p4·p6·p8
    for (let index = 0; index < 4; index += 1) {
      const match = currentMatch(game);
      expect(match).not.toBeNull();
      game = pickWinner(game, match![1].id);
      if (index < 3) expect(game.matchIndex).toBe(index + 1);
    }

    expect(game.round.map((candidate) => candidate.id)).toEqual(['p2', 'p4', 'p6', 'p8']);
    expect(game.matchIndex).toBe(0);
    expect(matchCount(game)).toBe(2);
    expect(currentMatch(game)?.map((candidate) => candidate.id)).toEqual(['p2', 'p4']);
  });

  it('8강 → 4강 → 결승을 거쳐 7경기 뒤에 우승 후보가 정해진다', () => {
    const game = startGame(makeCandidates(8));
    let current = game;
    let matches = 0;
    const roundSizes: number[] = [];
    while (!current.champion) {
      roundSizes.push(current.round.length);
      current = pickWinner(current, currentMatch(current)![0].id);
      matches += 1;
    }

    expect(matches).toBe(7);
    expect(roundSizes).toEqual([8, 8, 8, 8, 4, 4, 2]);
    expect(current.champion?.id).toBe('p1');
    expect(currentMatch(current)).toBeNull();
  });

  it('지금 경기에 없는 후보를 고르거나 끝난 판에서 고르면 그대로다', () => {
    const game = startGame(makeCandidates(4));

    expect(pickWinner(game, 'p3')).toBe(game);
    const finished = playAlwaysFirst(game);
    expect(pickWinner(finished, 'p1')).toBe(finished);
  });

  it('2의 거듭제곱이 아닌 후보 수로는 시작할 수 없다', () => {
    expect(() => startGame(makeCandidates(6))).toThrow(RangeError);
    expect(() => startGame(makeCandidates(1))).toThrow(RangeError);
    expect([2, 4, 8, 16].every(isPlayableBracketSize)).toBe(true);
    expect([0, 1, 3, 6, 12].some(isPlayableBracketSize)).toBe(false);
  });

  it('라운드 이름은 후보 수에 강을 붙이고 2명이면 결승이다', () => {
    expect(roundLabel(8)).toBe('8강');
    expect(roundLabel(4)).toBe('4강');
    expect(roundLabel(2)).toBe('결승');
  });
});
