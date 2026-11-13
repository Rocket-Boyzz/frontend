import type { WorldCupCandidate } from '../../api/worldCups';

/**
 * 월드컵 진행 상태(순수 값). 후보를 둘씩 맞붙여 이긴 쪽만 다음 라운드로 올린다.
 * 대진은 받은 순서대로 둘씩 묶는다(섞는 일은 데이터를 주는 쪽이 한다).
 */
export interface WorldCupGame {
  /** 지금 라운드에 올라온 후보. 앞에서부터 둘씩 한 경기다. */
  round: readonly WorldCupCandidate[];
  /** 지금 경기의 번호(0부터). */
  matchIndex: number;
  /** 지금 라운드에서 이긴 후보. 라운드가 끝나면 다음 라운드가 된다. */
  winners: readonly WorldCupCandidate[];
  /** 결승까지 끝나면 우승 후보. 진행 중에는 null. */
  champion: WorldCupCandidate | null;
}

/** 지금 경기. 끝났으면 null. */
export type WorldCupMatch = readonly [WorldCupCandidate, WorldCupCandidate];

/** 후보 수가 둘씩 맞붙어 한 명이 남는 수(2·4·8…)인지. */
export function isPlayableBracketSize(size: number): boolean {
  return Number.isInteger(size) && size >= 2 && (size & (size - 1)) === 0;
}

export function startGame(candidates: readonly WorldCupCandidate[]): WorldCupGame {
  if (!isPlayableBracketSize(candidates.length)) {
    throw new RangeError(`후보 수(${candidates.length})는 2의 거듭제곱이어야 합니다.`);
  }
  return { round: candidates, matchIndex: 0, winners: [], champion: null };
}

/** 지금 라운드의 이름. 후보 2개는 결승, 그 밖은 후보 수에 "강"을 붙인다(8강). */
export function roundLabel(roundSize: number): string {
  return roundSize === 2 ? '결승' : `${roundSize}강`;
}

/** 지금 라운드의 경기 수. */
export function matchCount(game: WorldCupGame): number {
  return game.round.length / 2;
}

export function currentMatch(game: WorldCupGame): WorldCupMatch | null {
  if (game.champion) return null;
  const first = game.round[game.matchIndex * 2];
  const second = game.round[game.matchIndex * 2 + 1];
  return [first, second];
}

/**
 * 지금 경기에서 winnerId 후보를 고른다. 지금 경기의 후보가 아니거나 이미 끝난 판이면 그대로 돌려준다.
 * 라운드의 마지막 경기이면 이긴 후보들로 다음 라운드를 열고, 결승이면 우승 후보를 정한다.
 */
export function pickWinner(game: WorldCupGame, winnerId: string): WorldCupGame {
  const match = currentMatch(game);
  const winner = match?.find((candidate) => candidate.id === winnerId);
  if (!winner) return game;

  const winners = [...game.winners, winner];
  if (game.matchIndex + 1 < matchCount(game)) {
    return { ...game, matchIndex: game.matchIndex + 1, winners };
  }
  if (winners.length === 1) {
    return { round: winners, matchIndex: 0, winners: [], champion: winner };
  }
  return { round: winners, matchIndex: 0, winners: [], champion: null };
}
