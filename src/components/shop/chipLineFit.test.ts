import { describe, expect, it } from 'vitest';
import { countChipsBeforeToggle } from './chipLineFit';

const GAP = 8;

describe('countChipsBeforeToggle (ROC-232)', () => {
  it('ROC-232: 칩이 모두 한 줄에 들어가면 접을 필요가 없어 null이다', () => {
    // 60 + 8 + 60 + 8 + 60 = 196
    expect(
      countChipsBeforeToggle({
        chipWidths: [60, 60, 60],
        toggleWidth: 70,
        lineWidth: 196,
        gap: GAP,
      }),
    ).toBeNull();
  });

  it('ROC-232: 한 줄을 넘으면 더보기 버튼까지 같은 줄에 들어가는 앞쪽 칩 수를 센다', () => {
    // 칩 4개는 4*60 + 3*8 = 264 > 200. 칩 n개 + 버튼은 n*(60+8) + 70: n=1 → 138, n=2 → 206 > 200
    expect(
      countChipsBeforeToggle({
        chipWidths: [60, 60, 60, 60],
        toggleWidth: 70,
        lineWidth: 200,
        gap: GAP,
      }),
    ).toBe(1);
    // 줄 너비 206이면 정확히 맞는 2개까지
    expect(
      countChipsBeforeToggle({
        chipWidths: [60, 60, 60, 60],
        toggleWidth: 70,
        lineWidth: 206,
        gap: GAP,
      }),
    ).toBe(2);
  });

  it('ROC-232: 줄이 아주 좁아도 맨 앞 칩(전체) 하나는 남긴다', () => {
    expect(
      countChipsBeforeToggle({ chipWidths: [60, 60], toggleWidth: 70, lineWidth: 50, gap: GAP }),
    ).toBe(1);
  });

  it('ROC-232: 아직 너비를 알 수 없으면(줄 너비 0, jsdom 등) 접지 않는다', () => {
    expect(
      countChipsBeforeToggle({ chipWidths: [60, 60], toggleWidth: 70, lineWidth: 0, gap: GAP }),
    ).toBeNull();
    expect(
      countChipsBeforeToggle({ chipWidths: [], toggleWidth: 70, lineWidth: 300, gap: GAP }),
    ).toBeNull();
  });
});
