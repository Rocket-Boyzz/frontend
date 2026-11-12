import { describe, expect, it } from 'vitest';
import { buildWorldCupRanking, formatWinRate } from './worldCupRanking';

/*
 * TC 시나리오 없음: ROC-297 — 랭킹은 우승 횟수 내림차순, 같으면 상품 이름 순이고 후보를 모두(0회 포함) 보인다.
 * 우승 비율은 우승 횟수 / 완료된 판 수를 %로 쓰고 소수 첫째 자리에서 반올림한다(공통 ADR-070 결정 12).
 */

const candidates = [
  { id: 'a', name: '짜장 비빔면', imageUrl: '' },
  { id: 'b', name: '가지 볶음밥', imageUrl: '' },
  { id: 'c', name: '나쵸', imageUrl: '' },
];

describe('buildWorldCupRanking', () => {
  it('ROC-297: 우승 횟수가 많은 순, 같으면 이름 순으로 1부터 순위를 붙이고 0회 후보도 넣는다', () => {
    const ranking = buildWorldCupRanking(
      candidates,
      new Map([
        ['a', 2],
        ['b', 2],
      ]),
      4,
    );

    expect(ranking.completedCount).toBe(4);
    expect(
      ranking.items.map(({ rank, product, winCount }) => [rank, product.name, winCount]),
    ).toEqual([
      [1, '가지 볶음밥', 2],
      [2, '짜장 비빔면', 2],
      [3, '나쵸', 0],
    ]);
  });

  it.each([
    [1, 3, 33.3],
    [2, 3, 66.7],
    [5, 24, 20.8],
    [15, 96, 15.6],
    [3, 3, 100],
    [0, 3, 0],
  ])('ROC-297: %i판 우승 / %i판 완료는 %f%%다(소수 첫째 자리 반올림)', (wins, completed, rate) => {
    const [top] = buildWorldCupRanking(candidates, new Map([['a', wins]]), completed).items;

    expect(top.winRate).toBe(rate);
  });

  it('ROC-297: 완료된 판이 없으면 우승 비율은 0이다(0으로 나누지 않는다)', () => {
    const ranking = buildWorldCupRanking(candidates, new Map(), 0);

    expect(ranking.items.map(({ winRate }) => winRate)).toEqual([0, 0, 0]);
    expect(ranking.items.map(({ product }) => product.name)).toEqual([
      '가지 볶음밥',
      '나쵸',
      '짜장 비빔면',
    ]);
  });

  it('ROC-297: 입력 후보 배열을 바꾸지 않는다', () => {
    const before = candidates.map(({ id }) => id);

    buildWorldCupRanking(candidates, new Map([['c', 1]]), 1);

    expect(candidates.map(({ id }) => id)).toEqual(before);
  });
});

describe('formatWinRate', () => {
  it('ROC-297: 소수 첫째 자리까지 쓰고 0이나 정수면 소수점을 붙이지 않는다', () => {
    expect(formatWinRate(29.2)).toBe('29.2%');
    expect(formatWinRate(25)).toBe('25%');
    expect(formatWinRate(0)).toBe('0%');
  });
});
